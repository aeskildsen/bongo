import { expect, test } from 'vitest';
import { newBox, startPatch, type Patch } from './patch.ts';
import { fromHash, NOT_SHARED, ownSounds, sharedPart, toHash, writtenTexts } from './share.ts';

/** Without the names in the code, which are new on the other side. */
function content(patch: Patch) {
	const place = (id: string) => patch.boxes.findIndex((box) => box.id === id);
	return {
		...patch,
		id: '',
		boxes: patch.boxes.map((box) => ({
			...box,
			id: '',
			lines: box.lines.map((line) => ({ ...line, id: '' }))
		})),
		cables: patch.cables.map(({ from, to }) => [place(from), place(to)])
	};
}
const through = async (patch: Patch) => fromHash((await toHash(sharedPart(patch)))!);
/** Makes a link from data that Bongo itself would not put into one. */
const linkOf = async (data: unknown) => (await toHash(data as never))!;

test('a patch is the same after it goes through a link', async () => {
	const patch = startPatch('Rummonster æøå 🎵');
	Object.assign(patch.boxes[1], { name: 'Bøvs', color: 'pink', icon: 'dog', volume: 7 });
	patch.boxes[1].lines[0].settings = { start: 3 };
	const read = (await through(patch))!;
	expect(content(read)).toEqual(content(patch));
});

test('a patch from a link cannot replace a patch of the browser', async () => {
	const patch = startPatch();
	const [one, two] = [(await through(patch))!, (await through(patch))!];
	const ids = [patch, one, two].flatMap(({ id, boxes }) => [id, ...boxes.map((box) => box.id)]);
	expect(new Set(ids).size).toBe(ids.length);
});

test('the link has only letters that each program keeps, and can have a full stop after it', async () => {
	const hash = (await toHash(sharedPart(startPatch())))!;
	expect(hash).toMatch(/^#p=[\w-]+$/);
	expect(hash.length).toBeLessThan(500);
	expect(await fromHash(`${hash}.`)).not.toBeNull();
});

test('a damaged link, or one with too much data, gives null', async () => {
	const hash = (await toHash(sharedPart(startPatch())))!;
	for (const wrong of ['', '#p=', '#p=abc', '#x', hash.slice(0, -20)])
		expect(await fromHash(wrong), wrong).toBeNull();
	expect(await fromHash(await linkOf({ name: 'no boxes' }))).toBeNull();
	expect(await toHash({ ...sharedPart(startPatch()), name: 'x'.repeat(300_000) })).toBeNull();
	// Few bytes in the link, and very many when it opens.
	const bomb = new Blob(['x'.repeat(50_000_000)]).stream();
	const packed = await new Response(
		bomb.pipeThrough(new CompressionStream('deflate-raw'))
	).arrayBuffer();
	expect(await fromHash(`#p=${Buffer.from(packed).toString('base64url')}`)).toBeNull();
});

test('a link has only the fields that this version knows', () => {
	const patch = startPatch();
	Object.assign(patch, { secret: 'hidden' });
	Object.assign(patch.boxes[0], { secret: 'hidden' });
	Object.assign(patch.boxes[0].lines[0], { secret: 'hidden' });
	patch.boxes[0].lines[0].settings = { hidden: 1 };
	expect(JSON.stringify(sharedPart(patch))).not.toContain('hidden');
});

test('the name of an own sound is not in the link', async () => {
	const patch = startPatch();
	patch.boxes.push(
		newBox('Sample', ['sample own_emma'], 0, 0),
		newBox('Sample', ['Sample own emma'], 0, 0),
		newBox('Sample', ['sample own_2'], 0, 0),
		newBox('Sample', ['sample loop_amen'], 0, 0)
	);
	expect(ownSounds(patch)).toEqual(['own_emma', 'own_2']);
	const read = (await through(patch))!;
	expect(JSON.stringify(read)).not.toContain('emma');
	expect(read.boxes.slice(3).map(({ lines }) => lines[0].text)).toEqual([
		`sample ${NOT_SHARED}`,
		`sample ${NOT_SHARED}`,
		`sample ${NOT_SHARED}`,
		'sample loop_amen'
	]);
	expect(ownSounds(read)).toEqual([]);
});

test('the list of texts has what a person wrote, and not what Bongo wrote', () => {
	expect(writtenTexts(sharedPart(startPatch()))).toEqual([]);
	expect(writtenTexts(sharedPart(startPatch('Bongo 1 (2)')))).toEqual([]);
	const patch = startPatch('Emmas beat');
	patch.boxes[0].name = 'Oskars bas';
	patch.boxes.push(
		newBox('Empty', ['hej Emma', 'saw 3 til Ida', 'sample min hund', 'steps 0 4 -', ''], 0, 0),
		newBox('Min gamle maskine', ['saw 3'], 0, 0)
	);
	expect(writtenTexts(sharedPart(patch))).toEqual([
		'Emmas beat',
		'Oskars bas',
		'hej Emma',
		'saw 3 til Ida',
		'sample min hund',
		'Min gamle maskine'
	]);
});
