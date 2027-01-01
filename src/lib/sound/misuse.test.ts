/**
 * What children write in a recipe that the program does not expect, and what must happen then.
 */
import { expect, test } from 'vitest';
import { readPatchGraph } from '../patch/graph.ts';
import { newBox, SPEAKER, startPatch, type Patch } from '../patch/patch.ts';
import { parseLine } from '../recipe/line.ts';
import { readRecipe } from '../recipe/recipe.ts';
import { suggest } from '../recipe/suggest.ts';
import { Machine, type Arg } from './machine.ts';

/** Plays a patch, and records the messages to the sound engine. */
function play(patch: Patch) {
	const sent: { address: string; args: Arg[] }[] = [];
	let id = 1000;
	const server = {
		time: 0,
		now: () => server.time,
		nextId: () => id++,
		send: (address: string, ...args: Arg[]) => void sent.push({ address, args }),
		sendAt: (_: number, address: string, ...args: Arg[]) => void sent.push({ address, args }),
		sample: () => ({ buffer: 0, peaks: [1], length: 1 })
	};
	const machine = new Machine(server, 0.4);
	machine.set(readPatchGraph(patch));
	const sounds = (name: string) =>
		sent.filter(({ address, args }) => address === '/s_new' && args[0] === `bg_${name}`);
	return { machine, server, sent, sounds };
}
const oneBox = (...lines: string[]): Patch => {
	const box = newBox('', lines, 0, 0);
	return { ...startPatch(), boxes: [box], cables: [{ from: box.id, to: SPEAKER }] };
};
const hints = (...lines: string[]) => [...readRecipe(newBox('', lines, 0, 0)).hints.values()];

test('a row that starts at 1 has notes that a person can hear', () => {
	const patch = oneBox('steps 1 2 3 4', 'sine 5');
	const { machine, sounds } = play(patch);
	for (let i = 0; i < 4; i++) machine.poke(patch.boxes[0].lines[0].id);
	const pitches = sounds('sine').map(({ args }) => Number(args[args.indexOf('freq') + 1]));
	expect(pitches).toHaveLength(4);
	expect(Math.min(...pitches)).toBeGreaterThan(30);
});

test('a drum plays each time, also with "never stops" from the sound before it', () => {
	const patch = oneBox('kick 5');
	const [line] = patch.boxes[0].lines;
	line.settings = { never: 1 };
	const { machine, server, sounds } = play(patch);
	for (server.time = 0; server.time < 3; server.time++) machine.poke(line.id);
	expect(sounds('kick')).toHaveLength(3);
});

test.each([
	['steps 48,60', [48, 60]],
	['steps 48, 60, 55', [48, 60, 55]],
	['steps 48 60 – 55', [48, 60, null, 55]],
	['beat 1 0 1 0', [1, null, 1, null]]
])('"%s" is a row', (text, numbers) => {
	expect(parseLine(text)).toMatchObject({ numbers, extra: null });
});

test.each(['steps', 'steps - -', 'chord', 'beat ----', 'chance 0'])(
	'"%s" lets no note through, and the recipe tells it',
	(text) => {
		expect(hints(text, 'saw 3')).not.toEqual([]);
	}
);

test('an effect above the sound does nothing, and the recipe tells it', () => {
	expect(hints('lowpass 4', 'square 5')).not.toEqual([]);
});

test.each([
	['tromme', 'kick'],
	['støj', 'noise'],
	['klokke', 'bell']
])('the Danish word "%s" finds "%s"', (danish, word) => {
	expect(suggest(danish)[0]).toBe(word);
});

test('many clicks on Stop do not break a large patch', () => {
	const boxes = Array.from({ length: 30 }, () =>
		newBox('', ['metro 4', 'saw 3', 'lowpass 4', 'dirt 5'], 0, 0)
	);
	const cables = boxes.map(({ id }) => ({ from: id, to: SPEAKER }));
	const { machine, sent } = play({ ...startPatch(), boxes, cables });
	for (let i = 0; i < 12; i++) machine.silence();
	expect(sent.filter(({ args }) => args.includes(undefined as never))).toEqual([]);
});

test('many long notes do not stop the drum of another machine', () => {
	const boxes = [
		newBox('', ['metro 8', 'chord 0 4 7 12', 'bell 3'], 0, 0),
		newBox('', ['metro 8', 'chord 0 4 7 12', 'strings 3'], 0, 0),
		newBox('', ['metro 4', 'kick 5'], 0, 0)
	];
	const cables = boxes.map(({ id }) => ({ from: id, to: SPEAKER }));
	const { machine, server, sounds } = play({ ...startPatch(), boxes, cables });
	machine.tempo(120);
	machine.clock(true);
	for (server.time = 0; server.time < 10; server.time += 0.025) machine.tick();
	// Two beats in a second.
	expect(sounds('kick').length).toBeGreaterThanOrEqual(19);
});

test('a circle of data cables gives some notes, and other machines get theirs', () => {
	const circle = newBox('', ['metro 4', 'chord 0 4 7'], 0, 0);
	const around = newBox('', ['up 2', 'chord 0 4 7'], 0, 0);
	const boxes = [
		circle,
		around,
		newBox('', ['saw 3'], 0, 0),
		newBox('', ['metro 4', 'kick 5'], 0, 0)
	];
	const cables = [
		{ from: circle.id, to: around.id },
		{ from: around.id, to: around.id },
		{ from: around.id, to: boxes[2].id },
		{ from: boxes[2].id, to: SPEAKER },
		{ from: boxes[3].id, to: SPEAKER }
	];
	const { machine, server, sounds } = play({ ...startPatch(), boxes, cables });
	machine.tempo(120);
	machine.clock(true);
	for (server.time = 0; server.time < 5; server.time += 0.025) machine.tick();
	expect(sounds('saw').length).toBeGreaterThan(0);
	expect(sounds('kick').length).toBeGreaterThanOrEqual(9);
});

test('only a cable that closes a circle has a limit on its sound', () => {
	const box = newBox('', ['saw 3', 'room 5'], 0, 0);
	const effect = newBox('', ['room 5'], 0, 0);
	const cables = [
		{ from: box.id, to: effect.id },
		{ from: effect.id, to: effect.id },
		{ from: effect.id, to: SPEAKER }
	];
	const { sent } = play({ ...startPatch(), boxes: [box, effect], cables });
	const loops = sent.filter(({ args }) => args[0] === 'bgLoop');
	expect(loops).toHaveLength(1);
});

test('a small row from an older patch plays the same notes, until a person writes a new one', () => {
	const patch = oneBox('steps 12 14', 'sine 5');
	const pitch = (exact: Record<string, number>) => {
		patch.boxes[0].lines[0].settings = exact;
		const { machine, sounds } = play(patch);
		machine.poke(patch.boxes[0].lines[0].id);
		const { args } = sounds('sine')[0];
		return Number(args[args.indexOf('freq') + 1]);
	};
	expect(pitch({ exact: 1 })).toBeCloseTo(16.35, 1);
	expect(pitch({})).toBeCloseTo(523.25, 1);
});
