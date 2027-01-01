/**
 * Plays a graph on the sound server.
 *
 * Each node is a group with an input bus, an output bus and its synths. Each link is a small synth
 * that copies a bus. Notes stay in JavaScript: each note becomes one synth with an exact start
 * time. An edit changes only the parts that are different, so that echoes continue.
 */
import { SPEAKER } from '../patch/patch.ts';
import type { Graph } from '../patch/graph.ts';
import { countsFromMiddle, MIDDLE_C, valuesOf, type Instruction } from '../recipe/line.ts';
import { ROUND, SCALES, WORDS } from '../recipe/words.ts';
import { AGAIN, boostOf, partOf, WHOLE, type Shape } from './form.ts';

export type Arg = string | number;

/** A recorded sound that is ready to play. */
export interface Loaded extends Shape {
	buffer: number;
}

export interface Server {
	/** The time in seconds. */
	now(): number;
	nextId(): number;
	send(address: string, ...args: Arg[]): void;
	sendAt(time: number, address: string, ...args: Arg[]): void;
	/** A recorded sound. While it loads: a promise that tells if it worked. */
	sample(name: string): Loaded | Promise<boolean>;
}

export interface Note {
	midi: number;
	time: number;
	/** In seconds. A key that is down has no length yet. */
	length?: number;
	key?: HeldKey;
	/** The nodes that this note came through. */
	trail?: string[];
}

interface Voice {
	node: string;
	id: number;
	midi: number;
	time: number;
	end: number;
	fade: number;
	/** Another sound took its place. */
	ended?: boolean;
}

export interface HeldKey {
	time: number;
	/** In seconds, after the key goes up. */
	length: number | null;
	voices: Voice[];
}

interface Node {
	instruction: Instruction | null;
	input: number;
	output: number;
	group: number;
	note(note: Note): void;
	update(instruction: Instruction): void;
	level?(value: number): void;
	key?(index: number, held: HeldKey): void;
	tick?(now: number): void;
	/** The clock starts or stops. */
	clock?(running: boolean): void;
}

/** The words that repeat a sound. Each number is one echo, up to the most that the word can use. */
const ECHOES: Record<string, { def: string; most: number }> = {
	echo: { def: 'bgEcho', most: 8 },
	pingpong: { def: 'bgPingpong', most: 1 }
};

export const SYNTH_DEFS = [
	'bgWire',
	'bgLoop',
	'bgScope',
	'bgMaster',
	'bgPass',
	...Object.values(ECHOES).map(({ def }) => def),
	...Object.keys(WORDS)
		.filter((word) => WORDS[word].gives === 'sound' && !ECHOES[word])
		.map((word) => `bg_${word}`)
];

const HEAD = 0;
const TAIL = 1;
/** The buses after the outputs and the inputs of the server are free. */
const FIRST_BUS = 40;
const BUSES = 2000;
const SPARE_BUS = FIRST_BUS + BUSES * 2;
/** A bus has a left and a right side. */
const SIDES = 2;
/** Longer than a person holds a key. */
const HELD = 100_000;
const MOST_VOICES = 64;
/** How many notes can come from one tick or one key. */
const MOST_NOTES = 2000;
/** How many times a note can go around in a circle of cables. */
const MOST_ROUNDS = 8;
/** How far ahead the clock sends notes, in seconds. */
const AHEAD = 0.12;

const flat = (controls: Record<string, number>): Arg[] => Object.entries(controls).flat();
const midiToHz = (midi: number) => 440 * 2 ** ((Math.max(0, Math.min(127, midi)) - 69) / 12);
const isNumber = (value: number | null): value is number => value !== null;

/** How long a sound rises, and how long it falls, in seconds. The SynthDefs use the same formulas. */
export const envelopeTimes = ({ start, fade }: Record<string, number>) => ({
	rise: 0.001 * 1500 ** (start / 10),
	fade: 0.04 * 100 ** (fade / 10)
});

/** A recorded sound has a form. Its envelope only prevents a click when a key goes up. */
export const SAMPLE_ENVELOPE = { start: 0, stay: 10, fade: 2 };

/** What a recorded sound adds to the values of its line. */
interface Recorded {
	controls: Record<string, number>;
	/** The length of the part that plays, at its own speed. */
	seconds: number;
}

export class Machine {
	/** Called for each note that leaves a node, for the picture on the screen. */
	onNote: (node: string, time: number, midi: number) => void = () => {};
	/** Called for each step of a row, also for a rest. */
	onStep: (node: string, time: number, step: number) => void = () => {};

	/** Called when a sound of a node starts, and again when its end is known. A held sound has no end yet. */
	onVoice: (node: string, id: number, start: number, end: number | null) => void = () => {};

	/** Called when a recorded sound that must play did not load. */
	onSampleLost: (name: string) => void = () => {};

	/** Called when a recorded sound starts at its place. The speed is 1 for the key in the middle. */
	onSample: (node: string, voice: number, time: number, speed: number) => void = () => {};

	private graph: Graph = { nodes: new Map(), links: [], levels: new Map() };
	private readonly nodes = new Map<string, Node>();
	private readonly wires = new Map<string, number>();
	/** The links that close a circle. They have a limit. */
	private loops = new Set<string>();
	private readonly targets = new Map<string, string[]>();
	private readonly buses = Array.from({ length: BUSES }, (_, i) => FIRST_BUS + i * SIDES);
	private readonly speakerBus: number;
	private readonly master: number;
	private readonly end: number;
	/** The outputs that carry the signal of a node to the screen. */
	private readonly scopes = new Map<number, { name: string; synth: number }>();
	private root: number;
	private order = '';
	private voices: Voice[] = [];
	private beat = 0.5;
	private running = false;
	private notesLeft = MOST_NOTES;

	constructor(
		private readonly server: Server,
		volume: number
	) {
		this.root = server.nextId();
		this.end = server.nextId();
		this.speakerBus = this.takeBus();
		server.send('/g_new', this.root, TAIL, 0);
		server.send('/g_new', this.end, TAIL, 0);
		this.master = this.synth('bgMaster', HEAD, this.end, { in: this.speakerBus, vol: volume });
	}

	set(graph: Graph): void {
		this.graph = graph;
		for (const [name, node] of this.nodes) {
			const next = graph.nodes.get(name);
			if (next === undefined || next?.word !== node.instruction?.word) this.remove(name, node);
		}
		for (const [name, next] of graph.nodes) {
			const node = this.nodes.get(name);
			if (!node) {
				this.nodes.set(name, this.make(name, next));
				// The new node has a new bus.
				for (const [output, scope] of this.scopes)
					if (scope.name === name) this.listen(name, output);
			} else if (next && JSON.stringify(next) !== JSON.stringify(node.instruction)) {
				node.instruction = next;
				node.update(next);
			}
		}
		this.connect();
		for (const [name, value] of graph.levels) this.nodes.get(name)?.level?.(value);
	}

	/** Beats in a minute. */
	tempo(value: number): void {
		this.beat = 60 / value;
		for (const node of this.nodes.values()) if (node.instruction) node.update(node.instruction);
	}

	/** From 0 to 1. */
	volume(value: number): void {
		this.server.send('/n_set', this.master, 'vol', value);
	}

	clock(running: boolean): void {
		this.running = running;
		for (const node of this.nodes.values()) node.clock?.(running);
	}

	/** Call this many times in a second. It sends the notes of the next moment. */
	tick(): void {
		if (!this.running) return;
		for (const node of this.nodes.values()) {
			this.notesLeft = MOST_NOTES;
			node.tick?.(this.server.now());
		}
	}

	/** Presses a key of the keyboard that a node makes. */
	keyDown(name: string, index: number): HeldKey {
		const held: HeldKey = { time: this.server.now(), length: null, voices: [] };
		this.notesLeft = MOST_NOTES;
		this.nodes.get(name)?.key?.(index, held);
		return held;
	}

	keyUp(held: HeldKey): void {
		held.length = Math.max(0.05, this.server.now() - held.time);
		for (const voice of held.voices) this.release(voice, held.length);
	}

	/** Sends one note into a node. */
	poke(name: string): void {
		this.notesLeft = MOST_NOTES;
		this.nodes.get(name)?.note({ midi: 60, time: this.server.now(), length: 0.3 });
	}

	/** Stops all sound at once, also echoes. */
	silence(): void {
		// Notes that start later have no group after this, so the server drops them.
		this.server.send('/n_free', this.root);
		for (const { input, output } of this.nodes.values()) this.freeBuses(input, output);
		this.nodes.clear();
		this.wires.clear();
		this.voices = [];
		this.order = '';
		this.root = this.server.nextId();
		this.server.send('/g_new', this.root, HEAD, 0);
		this.set(this.graph);
	}

	/** Copies the signal of a node to an output of the server, for the screen. */
	listen(name: string, output: number): boolean {
		const node = this.nodes.get(name);
		if (!node) return false;
		const old = this.scopes.get(output);
		if (old) this.server.send('/n_free', old.synth);
		const synth = this.synth('bgScope', TAIL, this.end, { in: node.output, out: output });
		this.scopes.set(output, { name, synth });
		return true;
	}

	// ---- Notes ----

	private emit(from: string, note: Note): void {
		// The limits stop a circle of note cables, which makes notes without end.
		if (this.notesLeft-- <= 0) return;
		const trail = note.trail ?? [];
		if (trail.filter((name) => name === from).length >= MOST_ROUNDS) return;
		this.onNote(from, note.time, note.midi);
		for (const to of this.targets.get(from) ?? [])
			this.nodes.get(to)?.note({ ...note, trail: [...trail, from] });
	}

	private play(
		name: string,
		node: Node,
		instruction: Instruction,
		note: Note,
		recorded: Recorded
	): void {
		const controls = { ...valuesOf(instruction), ...recorded.controls };
		const speed = midiToHz(note.midi) / midiToHz(MIDDLE_C);
		const whole = instruction.sample !== undefined && controls.play === WHOLE;
		const now = this.server.now();
		const time = Math.max(note.time, now);
		this.voices = this.voices.filter((voice) => voice.end > now);
		// The same note again takes the place of the one before. Without this, a long sound in a rhythm
		// becomes a pile of sounds.
		if (whole) {
			for (const voice of this.voices) {
				const same = voice.node === name && voice.midi === note.midi;
				if (same && voice.time < time && voice.end > time) this.cut(voice, time);
			}
		}
		if (this.voices.length >= MOST_VOICES && !this.makeRoom(name, now)) return;
		const { rise, fade } = envelopeTimes(controls);
		// A sound that does not stay always plays to its end, also when the note is short.
		const stays = controls.stay > 0 && !whole;
		const held = stays ? note.key : undefined;
		const own = whole ? recorded.seconds / speed : rise + fade;
		const length = stays ? (note.length ?? 0.25) : own;
		const voice: Voice = {
			node: name,
			id: this.server.nextId(),
			midi: note.midi,
			time,
			fade,
			end: held ? Infinity : time + length + fade
		};
		this.voices.push(voice);
		this.onVoice(name, voice.id, time, held ? null : time + length);
		if (instruction.sample !== undefined) this.onSample(name, voice.id, time, speed);
		this.server.sendAt(
			time,
			'/s_new',
			`bg_${instruction.word}`,
			voice.id,
			TAIL,
			node.group,
			...flat({
				out: node.output,
				freq: midiToHz(note.midi),
				...controls,
				dur: held ? HELD : length
			})
		);
		if (held?.length != null) this.release(voice, held.length);
		else held?.voices.push(voice);
	}

	/**
	 * Makes room for a new sound of a node. The node with the most sounds loses its oldest one, so
	 * that a line with many long sounds does not stop the others.
	 */
	private makeRoom(node: string, now: number): boolean {
		const counts = new Map<string, number>();
		for (const voice of this.voices) counts.set(voice.node, (counts.get(voice.node) ?? 0) + 1);
		const most = Math.max(...counts.values());
		const theirs = this.voices.filter((voice) => counts.get(voice.node) === most);
		const oldest = theirs.reduce((a, b) => (b.time < a.time ? b : a));
		// When no sound has started yet, a node does not take the place of its own earlier note.
		if (oldest.time > now && oldest.node === node) return false;
		this.voices.splice(this.voices.indexOf(oldest), 1);
		this.cut(oldest, Math.max(now, oldest.time));
		return true;
	}

	/** Stops a sound quickly, because a different one takes its place. */
	private cut(voice: Voice, time: number): void {
		this.server.sendAt(time + 0.002, '/n_set', voice.id, 'fade', 0, 'gate', 0);
		voice.ended = true;
		voice.end = time;
		this.onVoice(voice.node, voice.id, voice.time, time);
	}

	/** A note that "wait" made late also ends late. */
	private release(voice: Voice, length: number): void {
		if (voice.ended) return;
		const time = Math.max(voice.time + length, this.server.now());
		this.server.sendAt(time, '/n_set', voice.id, 'gate', 0);
		voice.end = time + voice.fade;
		this.onVoice(voice.node, voice.id, voice.time, time);
	}

	// ---- Nodes ----

	private make(name: string, instruction: Instruction | null): Node {
		const node: Node = {
			instruction,
			input: this.takeBus(),
			output: name === SPEAKER ? this.speakerBus : this.takeBus(),
			group: this.server.nextId(),
			note: (note) => this.emit(name, note),
			update: () => {}
		};
		this.server.send('/g_new', node.group, TAIL, this.root);
		if (!instruction) this.makePass(node);
		else if (WORDS[instruction.word].gives === 'notes') this.makeNotes(name, node);
		else if (ECHOES[instruction.word]) this.makeEcho(node);
		else if (WORDS[instruction.word].takes === 'notes') this.makeSound(name, node);
		else this.makeEffect(node);
		return node;
	}

	private inside(node: Node, def: string, controls: Record<string, number> = {}): number {
		return this.synth(def, TAIL, node.group, { in: node.input, out: node.output, ...controls });
	}

	private makePass(node: Node): void {
		const pass = this.inside(node, 'bgPass');
		let level = 5;
		node.level = (value) => {
			if (value !== level) this.server.send('/n_set', pass, 'loud', value);
			level = value;
		};
	}

	private makeEffect(node: Node): void {
		const effect = this.inside(node, `bg_${node.instruction!.word}`, valuesOf(node.instruction!));
		node.update = (next) => this.server.send('/n_set', effect, ...flat(valuesOf(next)));
	}

	private makeSound(name: string, node: Node): void {
		// One synth can play always. New notes only move its pitch.
		const isForever = ({ never, stay, play }: Record<string, number>) =>
			// A sound that does not stay cannot play always.
			play === AGAIN || (never === 1 && stay > 0);
		let drone: number | null = null;
		let { sample } = node.instruction!;
		let started = 0;
		/** The last note that came while the recorded sound loads. It plays when the sound is there. */
		let waiting: Note | null = null;
		/** What the recorded sound adds. It gives null while the sound loads. */
		const readRecorded = (note?: Note): Recorded | null => {
			const { sample } = node.instruction!;
			if (sample === undefined) return { controls: {}, seconds: 0 };
			const loaded = this.server.sample(sample);
			if ('buffer' in loaded) {
				const { buffer, peaks, length } = loaded;
				const values = valuesOf(node.instruction!);
				const part = partOf(values);
				const boost = boostOf(peaks, part, values.form);
				const seconds = ((part.end - part.place) / 10) * length;
				return { controls: { ...SAMPLE_ENVELOPE, buffer, boost }, seconds };
			}
			if (note && waiting) waiting = note;
			else if (note) {
				waiting = note;
				loaded.then((ok) => {
					const last = waiting!;
					waiting = null;
					if (ok && this.nodes.get(name) === node) node.note(last);
					else if (!ok) this.onSampleLost(sample);
				});
			}
			return null;
		};
		// The file starts to load now, so that it is there for the first note.
		readRecorded();
		const stop = () => {
			if (drone) {
				this.server.send('/n_set', drone, 'gate', 0);
				this.onVoice(name, drone, started, this.server.now());
			}
			drone = null;
		};
		node.note = (note) => {
			const controls = valuesOf(node.instruction!);
			const recorded = readRecorded(note);
			if (!recorded) return;
			if (!isForever(controls)) return this.play(name, node, node.instruction!, note, recorded);
			const time = Math.max(note.time, this.server.now());
			const freq = midiToHz(note.midi);
			const again = drone !== null;
			drone ??= this.server.nextId();
			if (!again) {
				started = time;
				this.onVoice(name, drone, time, null);
			}
			if (sample !== undefined) this.onSample(name, drone, time, freq / midiToHz(MIDDLE_C));
			if (again) return this.server.sendAt(time, '/n_set', drone, 'freq', freq, 't_hit', 1);
			// A recorded sound has an end, so it starts again and again.
			const loop: Record<string, number> = sample === undefined ? {} : { loop: 1 };
			const all = { out: node.output, freq, ...controls, ...recorded.controls, ...loop, dur: HELD };
			const def = `bg_${node.instruction!.word}`;
			this.server.sendAt(time, '/s_new', def, drone, TAIL, node.group, ...flat(all));
		};
		node.update = (next) => {
			const controls = valuesOf(next);
			const changed = next.sample !== sample;
			sample = next.sample;
			const recorded = readRecorded();
			// The next note starts the new recorded sound.
			if (!isForever(controls) || changed) stop();
			else if (drone)
				this.server.send('/n_set', drone, ...flat({ ...controls, ...recorded?.controls }));
		};
		node.clock = (running) => {
			if (!running) stop();
		};
	}

	private makeEcho(node: Node): void {
		// The sound itself goes straight through. Each number adds one echo.
		this.inside(node, 'bgPass');
		const { def, most } = ECHOES[node.instruction!.word];
		const echoes: { id: number; maxtime: number }[] = [];
		const stop = (echo: { id: number }) => this.server.send('/n_set', echo.id, 'gate', 0);
		node.update = (next) => {
			const { feedback, beats } = valuesOf(next);
			const times = next.numbers.filter(isNumber).slice(0, most);
			if (times.length === 0) times.push(beats);
			while (echoes.length > times.length) stop(echoes.pop()!);
			times.forEach((value, i) => {
				const time = Math.min(4, Math.max(0.0625, value)) * this.beat;
				// A short echo uses a short delay line, to save memory. A new size needs a new synth.
				const maxtime = [1, 3, 6.5].find((size) => time + 0.1 < size) ?? 6.5;
				if (echoes[i]?.maxtime === maxtime) {
					this.server.send('/n_set', echoes[i].id, ...flat({ time, feedback }));
					return;
				}
				if (echoes[i]) stop(echoes[i]);
				echoes[i] = { maxtime, id: this.inside(node, def, { time, feedback, maxtime }) };
			});
		};
		node.update(node.instruction!);
	}

	private makeNotes(name: string, node: Node): void {
		const value = (key: string) => valuesOf(node.instruction!)[key];
		const pass = (note: Note, change: Partial<Note> = {}) =>
			this.emit(name, { ...note, ...change });
		const { word } = node.instruction!;
		switch (word) {
			case 'keys':
				node.key = (index, held) => {
					const midi = 12 * (Math.round(value('octave')) + 1) + index;
					this.emit(name, { midi, time: this.server.now(), key: held });
				};
				break;
			case 'metro': {
				let last = 0;
				node.tick = (now) => {
					// All metronomes use the same grid, so that they meet at each new round.
					const gap = (ROUND * this.beat) / value('ticks');
					let count = Math.max(Math.ceil(now / gap), Math.floor(last / gap + 1.001));
					for (; count * gap < now + AHEAD; count++) {
						last = count * gap;
						this.emit(name, { midi: 60, time: last, length: gap / 2 });
					}
				};
				break;
			}
			case 'beat':
			case 'steps': {
				let count = 0;
				node.clock = () => (count = 0);
				node.note = (note) => {
					const row = node.instruction!.numbers;
					if (row.length === 0) return;
					const step = count++ % row.length;
					this.onStep(name, note.time, step);
					const number = row[step];
					if (number === null) return;
					// A row from an older patch keeps its exact notes.
					const { exact } = node.instruction!.settings;
					const from = !exact && countsFromMiddle(row) ? MIDDLE_C : 0;
					pass(note, word === 'steps' ? { midi: from + number } : {});
				};
				break;
			}
			case 'up':
				node.note = (note) => pass(note, { midi: note.midi + value('steps') });
				break;
			case 'repeat':
				node.note = (note) => {
					const gap = value('gap') * this.beat;
					for (let i = 0; i < Math.round(value('times')); i++) {
						pass(note, { time: note.time + i * gap, length: gap / 2, key: undefined });
					}
				};
				break;
			case 'chord':
				node.note = (note) => {
					const steps = node.instruction!.numbers.filter(isNumber).slice(0, 8);
					for (const step of steps) pass(note, { midi: note.midi + step });
				};
				break;
			case 'chance':
				node.note = (note) => {
					if (Math.random() * 10 < value('amount')) pass(note);
				};
				break;
			case 'random':
				node.note = (note) => {
					const ends = [value('lowest'), value('highest')];
					const low = Math.min(...ends);
					const midi = Math.floor(low + Math.random() * (Math.max(...ends) - low + 1));
					pass(note, { midi });
				};
				break;
			case 'wait':
				node.note = (note) => pass(note, { time: note.time + value('beats') * this.beat });
				break;
			default: {
				const scale = SCALES[word];
				node.note = (note) => {
					let midi = Math.round(note.midi);
					while (!scale.includes(((midi % 12) + 12) % 12)) midi--;
					pass(note, { midi });
				};
			}
		}
	}

	private remove(name: string, node: Node): void {
		// The synths fade for a moment, so that there is no click.
		this.server.send('/n_set', node.group, 'gate', 0);
		this.server.sendAt(this.server.now() + 0.05, '/n_free', node.group);
		this.giveBuses(node);
		this.nodes.delete(name);
		for (const [link, wire] of this.wires) {
			const [from, to] = link.split('>');
			if (from !== name && to !== name) continue;
			if (to !== name) this.server.send('/n_set', wire, 'gate', 0);
			this.wires.delete(link);
		}
	}

	// ---- Links ----

	private connect(): void {
		const order = this.sorted();
		const wanted = new Set(this.graph.links.map((link) => link.join('>')));
		/** The cables that go back to an earlier node, or to the same one. */
		const loops = new Set(
			[...wanted].filter((link) => {
				const [from, to] = link.split('>');
				return order.indexOf(from) >= order.indexOf(to);
			})
		);
		for (const [link, wire] of this.wires) {
			if (wanted.has(link) && this.loops.has(link) === loops.has(link)) continue;
			this.server.send('/n_set', wire, 'gate', 0);
			this.wires.delete(link);
		}
		this.loops = loops;
		this.targets.clear();
		for (const link of wanted) {
			const [from, to] = link.split('>');
			const source = this.nodes.get(from)!;
			const target = this.nodes.get(to)!;
			if (!this.wires.has(link)) {
				const controls = { in: source.output, out: target.input };
				this.wires.set(
					link,
					this.synth(loops.has(link) ? 'bgLoop' : 'bgWire', HEAD, target.group, controls)
				);
			}
			this.targets.set(from, [...(this.targets.get(from) ?? []), to]);
		}
		const groups = order.map((name) => this.nodes.get(name)!.group);
		if (groups.join() === this.order) return;
		this.order = groups.join();
		this.server.send('/n_order', TAIL, this.root, ...groups);
	}

	/** Puts each node after the nodes that feed it. A cable that goes back is one block late. */
	private sorted(): string[] {
		const sources = new Map<string, string[]>();
		for (const [from, to] of this.graph.links) {
			sources.set(to, [...(sources.get(to) ?? []), from]);
		}
		const seen = new Set<string>();
		const names: string[] = [];
		const visit = (name: string) => {
			if (seen.has(name)) return;
			seen.add(name);
			sources.get(name)?.forEach(visit);
			names.push(name);
		};
		[...this.graph.nodes.keys()].forEach(visit);
		return names;
	}

	// ---- The server ----

	private synth(
		def: string,
		where: number,
		group: number,
		controls: Record<string, number>
	): number {
		const id = this.server.nextId();
		this.server.send('/s_new', def, id, where, group, ...flat(controls));
		return id;
	}

	private takeBus(): number {
		// In an extremely large patch, the last nodes share one bus and are silent.
		return this.buses.shift() ?? SPARE_BUS;
	}

	private freeBuses(...buses: number[]): void {
		for (const bus of buses) {
			if (bus !== this.speakerBus && bus !== SPARE_BUS) this.buses.push(bus);
		}
	}

	private giveBuses(node: Node): void {
		// The old synths can still fade, so a bus waits before its next use.
		setTimeout(() => this.freeBuses(node.input, node.output), 500);
	}
}
