/**
 * Starts flux-engine (the SuperCollider server in an AudioWorklet) and sends messages to it.
 * This is the only module that knows where the engine comes from.
 */
import { resolve } from '$app/paths';
import type { SuperSonic } from 'flux-engine';
import { isOwn } from '../recipe/samples.ts';
import type { Arg, Server } from './machine.ts';
import { readRecording } from './recordings.ts';
import { gainFor, mix, toWav } from './wav.ts';

const OUTPUTS = 32;
/** How long a sound file that did not load waits for the next try, in milliseconds. */
const RETRY = 500;

/**
 * A phone permits sound when the finger goes up, not when it goes down. It also stops the sound
 * for a call or a locked screen. Each touch and each key tries to start the sound again.
 */
function keepAwake(audio: AudioContext): void {
	// Without this, an iPhone is silent when its ring switch is off.
	const { audioSession } = navigator as { audioSession?: { type: string } };
	if (audioSession) audioSession.type = 'playback';
	const wake = () => {
		if (audio.state !== 'running') audio.resume().catch(() => {});
	};
	for (const event of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) {
		addEventListener(event, wake, { capture: true, passive: true });
	}
	document.addEventListener('visibilitychange', wake);
	wake();
}

/** The large files of the engine. */
const FILES = [
	'supersonic.js',
	'wasm/clockwork-scsynth.wasm',
	'workers/clockwork_audio_worklet.js'
];
const siteURL = () => new URL(resolve('/'), location.href).href;
const distURL = () => `${siteURL()}flux-engine/dist/`;

/** Gets the files when the page opens, so that the first note does not wait for them. */
export function preload(): void {
	for (const file of FILES) fetch(distURL() + file).catch(() => {});
}

/** Can the browser get the files of the engine now? */
export const canLoad = (): Promise<boolean> =>
	fetch(distURL() + FILES[0], { method: 'HEAD', cache: 'no-store' }).then(
		({ ok }) => ok,
		() => false
	);

function isRunning(audio: AudioContext): Promise<void> {
	return new Promise((done) => {
		const look = () => {
			if (audio.state !== 'running') return;
			audio.removeEventListener('statechange', look);
			done();
		};
		audio.addEventListener('statechange', look);
		look();
	});
}

/**
 * A context can say that it runs before the sound device takes any sound. The clock of the engine is
 * zero until then. A note that starts at zero gets a wrong end time, and never stops.
 */
async function hasTime(clock: { now(): number }): Promise<void> {
	while (!(clock.now() > 0)) await new Promise((done) => setTimeout(done, 10));
}

async function readSample(name: string): Promise<ArrayBuffer> {
	if (isOwn(name)) {
		const recording = await readRecording(name);
		if (!recording) throw new Error('This recording is not in this browser');
		return recording;
	}
	const file = await fetch(`${distURL()}samples/${name}.flac`);
	if (!file.ok) throw new Error(`No sound file for ${name}: ${file.status}`);
	return file.arrayBuffer();
}

export class Engine implements Server {
	private readonly clock: NonNullable<SuperSonic['clock']>;
	private readonly zero: number;

	private constructor(
		private readonly server: SuperSonic,
		private readonly osc: typeof SuperSonic.osc,
		readonly audio: AudioContext,
		/** The first one has the sound. The others carry signals to the screen, but the second is free. */
		readonly outputs: AnalyserNode[]
	) {
		if (!server.clock) throw new Error('The engine has no clock');
		this.clock = server.clock;
		this.zero = this.clock.now();
	}

	/** A browser permits sound only after a person presses something. Call this from that event. */
	static async start(synthDefs: string[]): Promise<Engine> {
		// The context must start in the event itself, so nothing can wait before this line.
		const audio = new AudioContext({ latencyHint: 'interactive', sampleRate: 48000 });
		keepAwake(audio);
		try {
			return await Engine.connect(audio, synthDefs);
		} catch (error) {
			audio.close().catch(() => {});
			throw error;
		}
	}

	private static tries = 0;
	private static async connect(audio: AudioContext, synthDefs: string[]): Promise<Engine> {
		const dist = distURL();
		// A browser can remember that a module did not load, so each new try has a new address.
		const again = Engine.tries++ ? `?${Engine.tries}` : '';
		const module: { SuperSonic: typeof SuperSonic } = await import(
			/* @vite-ignore */ `${dist}supersonic.js${again}`
		);
		const server = new module.SuperSonic({
			baseURL: dist,
			coreBaseURL: dist,
			synthdefBaseURL: `${siteURL()}synthdefs/`,
			audioContext: audio,
			autoConnect: false,
			scsynthOptions: {
				numOutputBusChannels: OUTPUTS,
				realTimeMemorySize: 131072,
				// The default of 1024 silently drops notes in a large patch.
				maxNodes: 8192,
				numAudioBusChannels: 4096
			}
		});
		await server.init();
		await server.loadSynthDefs(synthDefs);
		await isRunning(audio);
		if (server.clock) await hasTime(server.clock);
		const split = audio.createChannelSplitter(OUTPUTS);
		(server.node as unknown as AudioNode).connect(split);
		// Outputs 0 and 1 are the left and the right side of the sound.
		const sound = audio.createChannelMerger(2);
		split.connect(sound, 0, 0);
		split.connect(sound, 1, 1);
		sound.connect(audio.destination);
		const outputs = Array.from({ length: OUTPUTS }, (_, i) => {
			const analyser = audio.createAnalyser();
			analyser.fftSize = 1024;
			analyser.smoothingTimeConstant = 0.6;
			// An analyser mixes the two sides of the sound.
			if (i === 0) sound.connect(analyser);
			else split.connect(analyser, i);
			return analyser;
		});
		return new Engine(server, module.SuperSonic.osc, audio, outputs);
	}

	private readonly samples = new Map<string, number | Promise<boolean>>();
	private buffers = 0;

	/** Loads a recorded sound at its first use. After an error, a later use tries again. */
	sample(name: string): number | Promise<boolean> {
		const known = this.samples.get(name);
		if (known !== undefined) return known;
		const loading = this.loadSample(name).then(
			(buffer) => {
				this.samples.set(name, buffer);
				return true;
			},
			(error: unknown) => {
				console.error(error);
				setTimeout(() => this.samples.delete(name), RETRY);
				return false;
			}
		);
		this.samples.set(name, loading);
		return loading;
	}

	/** The engine can also get the file, but it tries for many seconds before it tells about an error. */
	private async loadSample(name: string): Promise<number> {
		const sound = await this.audio.decodeAudioData(await readSample(name));
		const buffer = this.buffers++;
		const sides = Array.from({ length: sound.numberOfChannels }, (_, i) => sound.getChannelData(i));
		const samples = mix(sides);
		const { sampleRate } = sound;
		const wav = toWav(samples, sampleRate, gainFor(samples, sampleRate));
		await this.server.loadSample(buffer, wav);
		return buffer;
	}

	/** Removes a recorded sound from the memory. */
	async forget(name: string): Promise<void> {
		// It can be on its way.
		await this.samples.get(name);
		const buffer = this.samples.get(name);
		this.samples.delete(name);
		if (typeof buffer === 'number') this.send('/b_free', buffer);
	}

	now(): number {
		return this.clock.now() - this.zero;
	}

	nextId(): number {
		return this.server.nextNodeId();
	}

	send(address: string, ...args: Arg[]): void {
		this.server.send(address, ...args);
	}

	sendAt(time: number, address: string, ...args: Arg[]): void {
		if (time <= this.now() + 0.004) this.send(address, ...args);
		else this.server.sendOSC(this.osc.encodeSingleBundle(time + this.zero, address, args));
	}
}
