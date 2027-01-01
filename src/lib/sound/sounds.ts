/** Reads recorded sounds: those of Bongo, and those that a person added. */
import { resolve } from '$app/paths';
import { isOwn } from '../recipe/samples.ts';
import type { Shape } from './form.ts';
import { readRecording } from './recordings.ts';
import { mix, peaksOf, toWav, trim } from './wav.ts';

/** One channel. */
export interface Sound {
	samples: Float32Array;
	rate: number;
}

async function decode(bytes: ArrayBuffer): Promise<Sound> {
	// This context plays nothing, so it works before a person presses something.
	const reader = new OfflineAudioContext(1, 1, 48000);
	const sound = await reader.decodeAudioData(bytes);
	const sides = Array.from({ length: sound.numberOfChannels }, (_, i) => sound.getChannelData(i));
	return { samples: mix(sides), rate: sound.sampleRate };
}

async function readBytes(name: string): Promise<ArrayBuffer> {
	if (isOwn(name)) {
		const recording = await readRecording(name);
		if (!recording) throw new Error('This sound is not in this browser');
		return recording;
	}
	const site = new URL(resolve('/'), location.href).href;
	const file = await fetch(`${site}flux-engine/dist/samples/${name}.flac`);
	if (!file.ok) throw new Error(`No sound file for ${name}: ${file.status}`);
	return file.arrayBuffer();
}
export const readSound = async (name: string): Promise<Sound> => decode(await readBytes(name));

/** The number of bars in a picture. */
const PARTS = 130;
export const shapeOfSound = ({ samples, rate }: Sound): Shape => ({
	peaks: peaksOf(samples, PARTS),
	length: samples.length / rate
});
const shapes = new Map<string, Promise<Shape>>();
export function shapeOf(name: string): Promise<Shape> {
	let shape = shapes.get(name);
	if (!shape) {
		shape = readSound(name).then(shapeOfSound);
		shapes.set(name, shape);
		// The next look tries again.
		shape.catch(() => shapes.delete(name));
	}
	return shape;
}
export const forgetShape = (name: string): void => void shapes.delete(name);

/**
 * Makes a sound of a person ready to save. It cuts the sound after a number of seconds, and removes
 * the silence at both ends. It gives null when there is nothing to hear.
 */
export async function prepare(
	bytes: ArrayBuffer,
	longest: number
): Promise<{ wav: ArrayBuffer; cut: boolean } | null> {
	const { samples, rate } = await decode(bytes);
	const most = Math.round(longest * rate);
	const part = trim(samples.subarray(0, most), rate);
	return part && { wav: toWav(part, rate), cut: samples.length > most };
}
