import type { Graph } from '../patch/graph.ts';
import { canLoad, Engine, preload } from './engine.ts';
import { Machine, SYNTH_DEFS, type HeldKey } from './machine.ts';

/** The sound for the screen. It starts the engine at the first press, and remembers what to play. */
export class Player {
	/** Called for each step of a row. The delay is in milliseconds. */
	readonly stepListeners = new Set<(node: string, delay: number, step: number) => void>();
	/** Called when a note leaves a node. The delay is in milliseconds. */
	readonly noteListeners = new Set<(node: string, delay: number, midi: number) => void>();
	/** Called when a sound of a line starts, and when its end is known. The times are for performance.now(). */
	readonly voiceListeners = new Set<
		(node: string, id: number, start: number, end: number | null) => void
	>();
	/** Called when a recorded sound of a line starts at its place. The time is for performance.now(). */
	readonly sampleListeners = new Set<
		(node: string, voice: number, time: number, speed: number) => void
	>();
	/** "offline" can become better, and the next press tries again. */
	state = $state<'silent' | 'starting' | 'ready' | 'offline' | 'broken'>('silent');
	/** Called when a recorded sound did not load. */
	onSampleLost: (name: string) => void = () => {};
	readonly preload = preload;
	#engine: Engine | null = null;
	#machine: Machine | null = null;
	#graph: Graph | null = null;
	#volume = 0;
	#tempo = 110;
	#running = false;
	#wave = new Float32Array(1024);
	#spectrum = new Uint8Array(512);
	#listeners = new Map<string, { output: number; time: number }>();
	/** The keys that are down, by keyboard and key. The value is null while the engine starts. */
	#keys = new Map<string, HeldKey | null>();

	set(graph: Graph): void {
		this.#graph = graph;
		// A removed node has no signal. The output becomes free.
		for (const node of [...this.#listeners.keys()]) {
			if (!graph.nodes.has(node)) this.#listeners.delete(node);
		}
		this.#machine?.set(graph);
	}

	/** From 0 to 10. */
	volume(value: number): void {
		this.#volume = value / 10;
		this.#machine?.volume(this.#hushed ? 0 : this.#volume);
	}

	#hushed = false;
	/** Makes everything silent while the microphone is open, or it would record Bongo itself. */
	hush(on: boolean): void {
		this.#hushed = on;
		this.volume(this.#volume * 10);
		// The person pressed Start while the microphone was open.
		if (!on && this.#running) this.start();
	}

	/** Removes a recorded sound from the memory. */
	async forget(name: string): Promise<void> {
		await this.#engine?.forget(name);
	}

	tempo(value: number): void {
		this.#tempo = value;
		this.#machine?.tempo(value);
	}

	/** Presses a key of the keyboard that a line makes. */
	async keyDown(line: string, index: number): Promise<void> {
		const key = `${line}:${index}`;
		if (this.#keys.has(key)) return;
		this.#keys.set(key, null);
		this.#lastKey = key;
		const starting = !this.#machine;
		if (!this.#machine) await this.start();
		if (!this.#machine) return;
		// Only the last of the short presses plays, or all of them would sound at the same time.
		if (starting && this.#lastKey !== key && !this.#keys.has(key)) return;
		if (this.#keys.has(key)) this.#keys.set(key, this.#machine.keyDown(line, index));
		else {
			// The key went up while the engine started. The first press must still give a sound.
			const held = this.#machine.keyDown(line, index);
			setTimeout(() => this.#machine?.keyUp(held), 200);
		}
	}

	#lastKey = '';

	keyUp(line: string, index: number): void {
		const key = `${line}:${index}`;
		const held = this.#keys.get(key);
		this.#keys.delete(key);
		if (held) this.#machine?.keyUp(held);
	}

	clock(running: boolean): void {
		this.#running = running;
		this.#machine?.clock(running);
	}

	poke(node: string): void {
		this.start().then(() => this.#machine?.poke(node));
	}

	silence(): void {
		this.#machine?.silence();
	}

	/** What the speaker plays now. */
	speaker(): Float32Array | null {
		return this.#engine && this.#read(0);
	}

	speakerSpectrum(): Uint8Array | null {
		if (!this.#engine) return null;
		this.#engine.outputs[0].getByteFrequencyData(this.#spectrum);
		return this.#spectrum;
	}

	/**
	 * The signal that a node gives now. The engine has a limited number of outputs for this, so the
	 * node that the screen did not ask for in the longest time loses its output.
	 */
	wave(node: string): Float32Array | null {
		if (!this.#engine || !this.#machine) return null;
		const now = performance.now();
		let listener = this.#listeners.get(node);
		if (!listener) {
			const used = new Set([...this.#listeners.values()].map(({ output }) => output));
			let output = this.#engine.outputs.findIndex((_, i) => i > 1 && !used.has(i));
			if (output < 0) {
				const [oldest, { output: free, time }] = [...this.#listeners].sort(
					(a, b) => a[1].time - b[1].time
				)[0];
				if (now - time < 500) return null;
				this.#listeners.delete(oldest);
				output = free;
			}
			if (!this.#machine.listen(node, output)) return null;
			listener = { output, time: now };
			this.#listeners.set(node, listener);
		}
		listener.time = now;
		return this.#read(listener.output);
	}

	#read(output: number): Float32Array {
		this.#engine!.outputs[output].getFloatTimeDomainData(this.#wave);
		return this.#wave;
	}

	#starting: Promise<void> | null = null;
	start(): Promise<void> {
		// A new sound engine takes the sound of a phone away from the microphone.
		if (this.#hushed && !this.#starting) return Promise.resolve();
		return (this.#starting ??= this.#start());
	}

	async #start(): Promise<void> {
		this.state = 'starting';
		try {
			this.#engine = await Engine.start(SYNTH_DEFS);
			const machine = new Machine(this.#engine, this.#hushed ? 0 : this.#volume);
			machine.tempo(this.#tempo);
			if (this.#graph) machine.set(this.#graph);
			machine.clock(this.#running);
			const delay = (time: number) => Math.max(0, time - this.#engine!.now()) * 1000;
			machine.onNote = (node, time, midi) => {
				for (const listener of this.noteListeners) listener(node, delay(time), midi);
			};
			machine.onStep = (node, time, step) => {
				for (const listener of this.stepListeners) listener(node, delay(time), step);
			};
			machine.onSampleLost = (name) => this.onSampleLost(name);
			machine.onVoice = (node, id, start, end) => {
				const now = performance.now();
				const at = (time: number) => now + (time - this.#engine!.now()) * 1000;
				for (const listener of this.voiceListeners) {
					listener(node, id, at(start), end === null ? null : at(end));
				}
			};
			machine.onSample = (node, voice, time, speed) => {
				const at = performance.now() + (time - this.#engine!.now()) * 1000;
				for (const listener of this.sampleListeners) listener(node, voice, at, speed);
			};
			setInterval(() => machine.tick(), 25);
			this.#machine = machine;
			this.state = 'ready';
		} catch (error) {
			console.error(error);
			this.state = (await canLoad()) ? 'broken' : 'offline';
			// The next press tries again.
			if (this.state === 'offline') this.#starting = null;
		}
	}
}
