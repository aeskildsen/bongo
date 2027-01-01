import { beforeEach, describe, expect, test, vi } from 'vitest';
import { readPatchGraph } from '../patch/graph.ts';
import { newBox, SPEAKER, type Patch, startPatch } from '../patch/patch.ts';
import { AGAIN, HOLD } from './form.ts';
import { Machine, type Arg, type Loaded, type Server } from './machine.ts';

/** Records the messages. It does not play. */
class FakeServer implements Server {
	time = 0;
	messages: { time: number; address: string; args: Arg[] }[] = [];
	private id = 1000;
	now = () => this.time;
	nextId = () => this.id++;
	send = (address: string, ...args: Arg[]) => this.sendAt(this.time, address, ...args);
	sendAt = (time: number, address: string, ...args: Arg[]) =>
		void this.messages.push({ time, address, args });

	/** The sounds that are there. The others wait for "load". */
	loaded = new Map<string, Loaded>();
	private loading = new Map<string, { promise: Promise<boolean>; end: (ok: boolean) => void }>();
	sample = (name: string) => {
		if (this.loaded.has(name)) return this.loaded.get(name)!;
		if (!this.loading.has(name)) {
			const { promise, resolve } = Promise.withResolvers<boolean>();
			this.loading.set(name, { promise, end: resolve });
		}
		return this.loading.get(name)!.promise;
	};
	load = async (name: string, ok = true) => {
		// Each sound is two seconds, and equally loud everywhere.
		const shape = { peaks: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1], length: 2 };
		if (ok) this.loaded.set(name, { buffer: this.loaded.size, ...shape });
		this.loading.get(name)!.end(ok);
		this.loading.delete(name);
		await Promise.resolve();
		await Promise.resolve();
	};

	started = (def: string) =>
		this.messages.filter(({ address, args }) => address === '/s_new' && args[0] === def);
	set = (id: Arg) =>
		this.messages.filter(({ address, args }) => address === '/n_set' && args[0] === id);
}

const control = (args: Arg[], name: string) => args[args.indexOf(name) + 1];

let server: FakeServer;
let machine: Machine;
const set = (patch: Patch) => machine.set(readPatchGraph(patch));
/** A patch with one box that goes to the speaker. */
const oneBox = (...lines: string[]): Patch => {
	const box = newBox('', lines, 0, 0);
	return { ...startPatch(), boxes: [box], cables: [{ from: box.id, to: SPEAKER }] };
};

beforeEach(() => {
	vi.useFakeTimers();
	server = new FakeServer();
	machine = new Machine(server, 0.4);
});

test('a key plays while it is down', () => {
	const patch = startPatch();
	set(patch);
	const held = machine.keyDown(patch.boxes[0].lines[0].id, 9);
	const [note] = server.started('bg_saw');
	expect(control(note.args, 'freq')).toBeCloseTo(440);
	expect(server.set(note.args[1])).toEqual([]);
	server.time = 2;
	machine.keyUp(held);
	expect(server.set(note.args[1])).toEqual([
		{ time: 2, address: '/n_set', args: [note.args[1], 'gate', 0] }
	]);
});

test('the screen hears when a sound starts, and when a key ends it', () => {
	const patch = startPatch();
	set(patch);
	const voices: unknown[][] = [];
	machine.onVoice = (node, _id, start, end) => voices.push([node, start, end]);
	const held = machine.keyDown(patch.boxes[0].lines[0].id, 0);
	server.time = 2;
	machine.keyUp(held);
	const line = patch.boxes[1].lines[0].id;
	expect(voices).toEqual([
		[line, 0, null],
		[line, 0, 2]
	]);
});

test('the screen gets the number that leaves each line', () => {
	const patch = oneBox('steps 48 60', 'up 7', 'saw 3');
	set(patch);
	const { id, lines } = patch.boxes[0];
	const numbers: unknown[][] = [];
	machine.onNote = (node, _time, midi) => numbers.push([node, midi]);
	machine.poke(`${id}:in:notes`);
	expect(numbers).toEqual([
		[`${id}:in:notes`, 60],
		[lines[0].id, 48],
		[lines[1].id, 55]
	]);
});

test('an edit of one line does not touch an echo', () => {
	const patch = oneBox('saw 3', 'echo 1/2');
	set(patch);
	const [echo] = server.started('bgEcho');
	patch.boxes[0].lines[0].text = 'sine 8';
	patch.boxes[0].lines.push({ id: 'room', text: 'room 5', settings: {} });
	set(patch);
	expect(server.started('bgEcho')).toHaveLength(1);
	expect(server.set(echo.args[1])).toEqual([]);
});

test('a ping pong has one echo that moves between the sides', () => {
	const patch = oneBox('saw 3', 'pingpong 1/4 1/2');
	set(patch);
	machine.tempo(120);
	const synths = server.started('bgPingpong');
	expect(synths).toHaveLength(1);
	const changes = server.set(synths[0].args[1]);
	expect(control(changes.at(-1)!.args, 'time')).toBeCloseTo(0.125);
	// Each bus has two sides, so no two buses are next to each other.
	const buses = server.messages.flatMap(({ args }) =>
		['in', 'out'].filter((name) => args.includes(name)).map((name) => +control(args, name))
	);
	expect(buses.filter((bus) => bus % 2)).toEqual([]);
});

test('the same graph again sends nothing', () => {
	const patch = oneBox('metro 4', 'kick 5', 'room 3');
	set(patch);
	server.messages = [];
	set(patch);
	expect(server.messages).toEqual([]);
});

test('metronomes with equal numbers stay together, also when one starts later', () => {
	const patch = oneBox('metro 8', 'kick 5');
	set(patch);
	machine.tempo(120);
	machine.clock(true);
	const run = (until: number) => {
		for (; server.time < until; server.time += 0.025) machine.tick();
	};
	run(1);
	const hat = newBox('', ['metro 8', 'hat 5'], 0, 0);
	patch.boxes.push(hat);
	patch.cables.push({ from: hat.id, to: SPEAKER });
	set(patch);
	run(2);
	const times = (def: string) => server.started(def).map(({ time }) => time);
	expect(times('bg_kick').slice(0, 4)).toEqual([0.25, 0.5, 0.75, 1]);
	expect(times('bg_hat').length).toBeGreaterThan(3);
	for (const time of times('bg_hat')) expect(times('bg_kick')).toContain(time);
});

test('a circle of note cables does not stop the program', () => {
	const patch = oneBox('up 1');
	const [box] = patch.boxes;
	patch.cables = [{ from: box.id, to: box.id }];
	set(patch);
	expect(() => machine.poke(box.lines[0].id)).not.toThrow();
});

test('a sound that never ends has one synth, and stops with the clock', () => {
	const patch = oneBox('saw 3');
	patch.boxes[0].lines[0].settings = { never: 1 };
	set(patch);
	const { id } = patch.boxes[0].lines[0];
	machine.poke(id);
	machine.poke(id);
	const drones = server.started('bg_saw');
	expect(drones).toHaveLength(1);
	machine.clock(false);
	expect(server.set(drones[0].args[1]).at(-1)?.args.slice(1)).toEqual(['gate', 0]);
});

test('after silence, the same patch plays again', () => {
	const patch = startPatch();
	const keys = patch.boxes[0].lines[0].id;
	set(patch);
	machine.keyDown(keys, 0);
	machine.silence();
	server.messages = [];
	machine.keyDown(keys, 0);
	expect(server.started('bg_saw')).toHaveLength(1);
});

test('the number of a metronome is its ticks in one round', () => {
	const patch = oneBox('metro 3', 'kick 5');
	patch.boxes.push({ ...newBox('', ['metro 4', 'hat 5'], 0, 0), id: 'hat' });
	patch.cables.push({ from: 'hat', to: SPEAKER });
	set(patch);
	machine.tempo(120);
	server.time = 1.9;
	machine.clock(true);
	// A round is two seconds, so a new one starts at 2.
	for (server.time = 1.9; server.time < 3.8; server.time += 0.025) machine.tick();
	const times = (def: string) => server.started(def).map(({ time }) => +time.toFixed(3));
	expect(times('bg_kick').slice(0, 3)).toEqual([2, 2.667, 3.333]);
	expect(times('bg_hat').slice(0, 4)).toEqual([2, 2.5, 3, 3.5]);
});

describe('a recorded sound', () => {
	const samplePatch = (sample?: string) => {
		const patch = oneBox('sample 5');
		if (sample) patch.boxes[0].lines[0].sample = sample;
		return patch;
	};
	const input = (patch: Patch) => `${patch.boxes[0].id}:in:notes`;

	test('starts to load before the first note, and plays from its place', async () => {
		const patch = samplePatch('misc_crow');
		set(patch);
		await server.load('misc_crow');
		machine.poke(input(patch));
		const [{ args }] = server.started('bg_sample');
		expect(control(args, 'buffer')).toBe(0);
		expect(control(args, 'place')).toBe(5);
		expect(args).not.toContain('loop');
	});

	test('plays only the last note that came while it loaded', async () => {
		const patch = samplePatch('misc_crow');
		set(patch);
		for (let i = 0; i < 5; i++) machine.poke(input(patch));
		expect(server.started('bg_sample')).toEqual([]);
		server.time = 3;
		await server.load('misc_crow');
		expect(server.started('bg_sample').map(({ time }) => time)).toEqual([3]);
	});

	test('does not play a note that waited, after a stop', async () => {
		const patch = samplePatch('misc_crow');
		set(patch);
		machine.poke(input(patch));
		machine.silence();
		await server.load('misc_crow');
		expect(server.started('bg_sample')).toEqual([]);
	});

	test('tells when it did not load', async () => {
		const patch = samplePatch('misc_crow');
		set(patch);
		const lost = vi.fn();
		machine.onSampleLost = lost;
		machine.poke(input(patch));
		await server.load('misc_crow', false);
		expect(lost).toHaveBeenCalledOnce();
		expect(server.started('bg_sample')).toEqual([]);
	});

	test('plays the whole part that the person chose, also with a short press', async () => {
		const patch = samplePatch('misc_crow');
		patch.boxes[0].lines[0].settings.end = 7.5;
		set(patch);
		await server.load('misc_crow');
		machine.poke(input(patch));
		const [{ args }] = server.started('bg_sample');
		expect(control(args, 'dur')).toBeCloseTo(0.5);
		expect(control(args, 'boost')).toBe(1);
	});

	test('takes the place of the same note before it, but not of a different note', async () => {
		const patch = samplePatch('misc_crow');
		patch.boxes[0].lines[0].text = 'sample 0';
		patch.boxes[0].lines.unshift({ id: 'row', text: 'steps 60 60 64', settings: {} });
		set(patch);
		await server.load('misc_crow');
		for (const time of [1, 1.5, 1.75]) {
			server.time = time;
			machine.poke(input(patch));
		}
		const ids = server.started('bg_sample').map(({ args }) => args[1]);
		expect(ids).toHaveLength(3);
		expect(ids.map((id) => server.set(id).map(({ time }) => time))).toEqual([[1.502], [], []]);
	});

	test('can stop with the note', async () => {
		const patch = samplePatch('misc_crow');
		patch.boxes[0].lines[0].settings.play = HOLD;
		set(patch);
		await server.load('misc_crow');
		machine.poke(input(patch));
		expect(control(server.started('bg_sample')[0].args, 'dur')).toBe(0.3);
	});

	test('that never ends goes around, and a new choice stops it', async () => {
		const patch = samplePatch('misc_crow');
		patch.boxes[0].lines[0].settings.play = AGAIN;
		set(patch);
		await server.load('misc_crow');
		machine.poke(input(patch));
		const [{ args }] = server.started('bg_sample');
		expect(control(args, 'loop')).toBe(1);
		patch.boxes[0].lines[0].sample = 'perc_door';
		set(patch);
		expect(server.set(args[1]).at(-1)?.args).toEqual([args[1], 'gate', 0]);
		await server.load('perc_door');
		machine.poke(input(patch));
		expect(control(server.started('bg_sample')[1].args, 'buffer')).toBe(1);
	});

	test('without a name, or with an unknown name, is the first one', async () => {
		for (const name of [undefined, '../secret']) {
			const patch = samplePatch(name);
			set(patch);
			machine.poke(input(patch));
			if (!name) await server.load('elec_bell');
		}
		expect(server.started('bg_sample')).toHaveLength(2);
	});
});
