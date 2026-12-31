import { beforeEach, expect, test, vi } from 'vitest';
import { readPatchGraph } from '../patch/graph.ts';
import { newBox, SPEAKER, type Patch, startPatch } from '../patch/patch.ts';
import { Machine, type Arg, type Server } from './machine.ts';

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
