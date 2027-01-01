/** The loudest part of each recorded sound gets this level, so that a new choice does not surprise the ears. */
const LOUDNESS = 0.25;
const PEAK = 0.9;
/** The parts that this looks at, in seconds. */
const PART = 0.1;

/** How much louder a sound must be. A short click has a high peak, so the peak also sets a limit. */
export function gainFor(samples: Float32Array, rate: number): number {
	const size = Math.round(rate * PART);
	let peak = 0;
	let loudest = 0;
	for (let start = 0; start < samples.length; start += size) {
		let sum = 0;
		for (const sample of samples.subarray(start, start + size)) {
			sum += sample * sample;
			peak = Math.max(peak, Math.abs(sample));
		}
		loudest = Math.max(loudest, sum / size);
	}
	return peak ? Math.min(PEAK / peak, LOUDNESS / Math.sqrt(loudest)) : 1;
}

export function mix(channels: Float32Array[]): Float32Array {
	return channels[0].map(
		(_, i) => channels.reduce((sum, channel) => sum + channel[i], 0) / channels.length
	);
}

/** A recording that is quieter than this has nothing to hear. */
const SILENT = 0.005;
/** The start and the end go away until the sound has this part of its peak. */
const HEARD = 0.05;
/** What stays before and after the sound, in seconds. */
const ROOM = 0.02;

/** Removes the silence before and after a sound, so that a key plays it at once. */
export function trim(samples: Float32Array, rate: number): Float32Array | null {
	const peak = samples.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0);
	if (peak < SILENT) return null;
	const heard = (sample: number) => Math.abs(sample) >= peak * HEARD;
	const room = Math.round(rate * ROOM);
	const start = Math.max(0, samples.findIndex(heard) - room);
	return samples.slice(start, samples.findLastIndex(heard) + room);
}

/** The loudest place in each part of a sound, for a picture of it. */
export function peaksOf(samples: Float32Array, parts: number): number[] {
	const size = samples.length / parts;
	const peaks = Array.from({ length: parts }, (_, i) =>
		samples
			.subarray(
				Math.floor(i * size),
				Math.max(Math.floor(i * size) + 1, Math.floor((i + 1) * size))
			)
			.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0)
	);
	const highest = Math.max(...peaks);
	return highest ? peaks.map((peak) => peak / highest) : peaks;
}

/** A sound file with one channel. The synths read only one, and Bongo puts it on both sides. */
export function toWav(samples: Float32Array, rate: number, gain = 1): ArrayBuffer {
	const bytes = samples.length * 2;
	const view = new DataView(new ArrayBuffer(44 + bytes));
	const text = (at: number, letters: string) =>
		[...letters].forEach((letter, i) => view.setUint8(at + i, letter.charCodeAt(0)));
	text(0, 'RIFF');
	view.setUint32(4, 36 + bytes, true);
	text(8, 'WAVEfmt ');
	view.setUint32(16, 16, true);
	view.setUint16(20, 1, true);
	view.setUint16(22, 1, true);
	view.setUint32(24, rate, true);
	view.setUint32(28, rate * 2, true);
	view.setUint16(32, 2, true);
	view.setUint16(34, 16, true);
	text(36, 'data');
	view.setUint32(40, bytes, true);
	samples.forEach((sample, i) =>
		view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, sample * gain)) * 32767, true)
	);
	return view.buffer as ArrayBuffer;
}
