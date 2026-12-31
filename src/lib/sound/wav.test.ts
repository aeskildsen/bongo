import { expect, test } from 'vitest';
import { gainFor, mix, peaksOf, toWav, trim } from './wav.ts';

const tone = (level: number, seconds = 1) =>
	Float32Array.from({ length: 8000 * seconds }, (_, i) => level * Math.sin(i / 3));

test('a quiet sound and a loud sound get the same level, and no sound passes the limit', () => {
	expect(0.1 * gainFor(tone(0.1), 8000)).toBeCloseTo(0.8 * gainFor(tone(0.8), 8000), 2);
	const click = new Float32Array(8000);
	click[10] = 0.5;
	expect(0.5 * gainFor(click, 8000)).toBeCloseTo(0.9);
	expect(gainFor(new Float32Array(100), 8000)).toBe(1);
});

test('two sides become one', () => {
	expect([...mix([Float32Array.of(1, 0), Float32Array.of(0, -0.5)])]).toEqual([0.5, -0.25]);
});

test('the file has the correct size, rate and samples', () => {
	const view = new DataView(toWav(Float32Array.of(0, 0.5, -2), 48000));
	expect(view.byteLength).toBe(50);
	expect(view.getUint32(24, true)).toBe(48000);
	expect([44, 46, 48].map((at) => view.getInt16(at, true))).toEqual([0, 16383, -32767]);
});

test('the silence before and after a recording goes away', () => {
	const samples = new Float32Array(8000);
	samples.fill(0.001);
	samples.fill(0.5, 4000, 5000);
	const short = trim(samples, 1000)!;
	expect(short.length).toBe(1039);
	expect(short.findIndex((sample) => sample === 0.5)).toBe(20);
	expect(trim(new Float32Array(8000), 1000)).toBeNull();
	expect(trim(new Float32Array(0), 1000)).toBeNull();
});

test('a picture has the loudest place of each part', () => {
	expect(peaksOf(Float32Array.of(0, 0.1, -0.5, 0, 0.25, 0), 3).map((x) => +x.toFixed(2))).toEqual([
		0.2, 1, 0.5
	]);
	expect(peaksOf(new Float32Array(3), 5)).toEqual([0, 0, 0, 0, 0]);
});
