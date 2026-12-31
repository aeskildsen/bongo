import { describe, expect, test, vi } from 'vitest';
import { readPatchGraph } from './graph.ts';
import { readPatch, SPEAKER, startPatch } from './patch.ts';
import { PatchStore, type PatchStorage } from './store.ts';

const copy = (value: unknown) => JSON.parse(JSON.stringify(value));

function memory(limit = Infinity): PatchStorage {
	const data = new Map<string, string>();
	return {
		getItem: (key) => data.get(key) ?? null,
		setItem: (key, value) => {
			if (value.length > limit) throw new Error('full');
			data.set(key, value);
		},
		removeItem: (key) => data.delete(key),
		key: (i) => [...data.keys()][i] ?? null,
		get length() {
			return data.size;
		}
	};
}

describe('the document', () => {
	test('is the same after it goes through JSON', () => {
		const patch = startPatch();
		expect(readPatch(copy(patch))).toEqual(patch);
	});

	test('from a newer version keeps what this version does not know', () => {
		const patch = copy(startPatch());
		patch.format = 9;
		patch.stage = 'moon';
		patch.boxes[0].colour = 'green';
		patch.boxes[1].lines.push({ id: 'new', text: 'cloud 5', settings: { size: 3 } });
		expect(readPatch(patch)).toEqual(patch);
	});

	test('with damaged parts keeps the good ones', () => {
		const patch = copy(startPatch());
		patch.boxes.push(null, 'box', { id: patch.boxes[0].id, lines: 7, x: 'left', volume: 99 });
		patch.cables.push({ from: 'nobody', to: SPEAKER }, 3);
		patch.tempo = null;
		const read = readPatch(patch)!;
		expect(read.boxes).toHaveLength(4);
		expect(read.boxes[3]).toMatchObject({ name: '', volume: 10, lines: [] });
		expect(new Set(read.boxes.map((box) => box.id)).size).toBe(4);
		expect(read.cables).toHaveLength(3);
		expect(read.tempo).toBe(110);
	});

	test('is null when the data is not a patch', () => {
		for (const data of [null, 3, 'x', [], {}]) expect(readPatch(data)).toBeNull();
	});
});

describe('the graph', () => {
	test('goes from the keys to the speaker', () => {
		const patch = startPatch();
		const [keyboard, maker] = patch.boxes;
		const { links } = readPatchGraph(patch);
		expect(links).toContainEqual([`${keyboard.id}:out`, `${maker.id}:in:notes`]);
		expect(links).toContainEqual([`${maker.id}:out`, SPEAKER]);
	});

	test('continues without a line that it does not know', () => {
		const patch = startPatch();
		patch.boxes[1].lines[1].text = 'cloud 5';
		const { nodes, links } = readPatchGraph(patch);
		expect(nodes.has(patch.boxes[1].lines[1].id)).toBe(false);
		expect(links).toContainEqual([patch.boxes[1].lines[0].id, `${patch.boxes[1].id}:out`]);
	});

	test('leaves out a cable without a socket, and the patch keeps it', () => {
		const patch = startPatch();
		patch.boxes = patch.boxes.slice(0, 2);
		patch.boxes[1].lines = [];
		const [keyboard] = patch.boxes;
		// Only the link inside the keyboard is left.
		expect(readPatchGraph(patch).links).toEqual([[keyboard.lines[0].id, `${keyboard.id}:out`]]);
		expect(patch.cables).toHaveLength(3);
	});
});

describe('the store', () => {
	test('opens the patch of the last time', () => {
		const storage = memory();
		const patch = { ...startPatch(), tempo: 77 };
		expect(new PatchStore(storage).save(patch)).toBe(true);
		expect(new PatchStore(storage).open()).toEqual(patch);
	});

	test('opens a new patch when the old one is damaged, and does not remove the old one', () => {
		const storage = memory();
		storage.setItem('bongo:open', 'a');
		storage.setItem('bongo:patch:a', '{"boxes": [');
		const store = new PatchStore(storage);
		const patch = store.open();
		store.save(patch);
		expect(patch.boxes).toHaveLength(3);
		expect(storage.getItem('bongo:patch:a')).toBe('{"boxes": [');
	});

	test('tells when it cannot save', () => {
		expect(new PatchStore(memory(10)).save(startPatch())).toBe(false);
	});
});

describe('many patches', () => {
	test('have different names, and are in the order of their names', () => {
		const store = new PatchStore(memory());
		for (let i = 0; i < 11; i++) store.save(store.fresh());
		const names = store.list().map(({ name }) => name);
		expect(names).toEqual(Array.from({ length: 11 }, (_, i) => `Bongo ${i + 1}`));
	});

	test('include a damaged one, and tell that it is damaged', () => {
		const storage = memory();
		const store = new PatchStore(storage);
		storage.setItem('bongo:patch:bad', '{"boxes":');
		store.save(store.fresh());
		expect(store.list().map(({ damaged }) => damaged)).toEqual([true, undefined]);
		expect(storage.getItem('bongo:patch:bad')).toBe('{"boxes":');
	});

	test('can go away and come back', () => {
		const store = new PatchStore(memory());
		const [one, two] = [startPatch('One'), startPatch('Two')];
		store.save(one);
		store.save(two);
		store.remove(one);
		expect(store.bin()).toEqual([{ id: one.id, name: 'One' }]);
		expect(store.list().map(({ name }) => name)).toEqual(['Two']);
		store.putBack(one.id);
		expect(store.bin()).toEqual([]);
		expect(store.load(one.id)).toEqual(one);
		expect(store.open().id).toBe(two.id);
	});
});

describe('two tabs', () => {
	test('a tab without changes does not write', () => {
		const storage = memory();
		const patch = startPatch();
		new PatchStore(storage).save(patch);
		const old = new PatchStore(storage);
		const seen = old.open();
		new PatchStore(storage).save({ ...patch, tempo: 200 });
		old.save(seen);
		expect(old.load(patch.id)!.tempo).toBe(200);
		expect(old.changed(`bongo:patch:${patch.id}`, seen)!.tempo).toBe(200);
	});

	test('a tab with a change keeps its own version', () => {
		const storage = memory();
		const store = new PatchStore(storage);
		const patch = startPatch();
		store.save(patch);
		expect(store.changed(`bongo:patch:${patch.id}`, { ...patch, tempo: 90 })).toBeNull();
	});
});

test('work stays in memory when the browser cannot save it', () => {
	const store = new PatchStore(memory(10));
	const [one, two] = [startPatch('One'), startPatch('Two')];
	expect(store.save(one)).toBe(false);
	expect(store.save(two)).toBe(false);
	expect(store.load(one.id)).toEqual(one);
	expect(store.list()).toHaveLength(2);
});

test('a deleted patch goes away after some weeks', () => {
	vi.useFakeTimers({ now: 0 });
	const store = new PatchStore(memory());
	const patch = startPatch();
	store.save(patch);
	store.remove(patch);
	vi.setSystemTime(20 * 24 * 3600 * 1000);
	expect(store.bin()).toHaveLength(1);
	vi.setSystemTime(40 * 24 * 3600 * 1000);
	expect(store.bin()).toHaveLength(0);
	vi.useRealTimers();
});

test('an older patch has the kind of a box in its name', () => {
	const read = readPatch({ boxes: [{ name: 'Kick' }, { kind: 'Kick', name: 'Boom' }] })!;
	expect(read.boxes[0]).toMatchObject({ kind: 'Kick', name: '' });
	expect(read.boxes[1]).toMatchObject({ kind: 'Kick', name: 'Boom' });
});

test('an older patch has no colors and icons, and those from a newer version stay', () => {
	const newer = { kind: 'Kick', color: 'gold', icon: 'parrot' };
	const read = readPatch({ boxes: [{ kind: 'Kick' }, newer] })!;
	expect(read.boxes.map(({ color, icon }) => [color, icon])).toEqual([
		['', ''],
		['gold', 'parrot']
	]);
});

test('an older patch keeps the speed of its metronomes', () => {
	const texts = ['metro 1/4', 'metro 1', 'metro 4', 'metro 3/4', 'metro', 'wait 1/2'];
	const data = { format: 1, boxes: [{ lines: texts.map((text) => ({ text })) }] };
	const once = readPatch(data)!;
	const read = (patch: typeof once) => patch.boxes[0].lines.map(({ text }) => text);
	expect(read(once)).toEqual(['metro 16', 'metro 4', 'metro 1', 'metro 5', 'metro', 'wait 1/2']);
	expect(read(readPatch(copy(once))!)).toEqual(read(once));
});

test('an older patch keeps the notes of its rows', () => {
	const texts = ['steps 48,5 60', 'steps 1 2 3', 'chord 0,5 7', 'wait 0,5'];
	const data = { format: 2, boxes: [{ lines: texts.map((text) => ({ text })) }] };
	const once = readPatch(data)!;
	const read = (patch: typeof once) =>
		patch.boxes[0].lines.map(({ text, settings }) => [text, settings]);
	expect(read(once)).toEqual([
		['steps 48.5 60', {}],
		['steps 1 2 3', { exact: 1 }],
		['chord 0.5 7', {}],
		['wait 0,5', {}]
	]);
	expect(read(readPatch(copy(once))!)).toEqual(read(once));
});

test('a line keeps the name of its recorded sound, but nothing that is not a name', () => {
	const patch = startPatch();
	Object.assign(patch.boxes[0].lines[0], { sample: 'from-a-newer-bongo' });
	Object.assign(patch.boxes[1].lines[0], { sample: 7 });
	const read = readPatch(JSON.parse(JSON.stringify(patch)))!;
	expect(read.boxes[0].lines[0].sample).toBe('from-a-newer-bongo');
	expect(read.boxes[1].lines[0]).not.toHaveProperty('sample');
});
