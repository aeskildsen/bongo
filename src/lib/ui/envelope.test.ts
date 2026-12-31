import { expect, test } from 'vitest';
import { drawEnvelope, playheadAt, valueAt, type Handle } from './envelope.ts';

test.each([
	{ start: 3, stay: 6, fade: 4.5, never: 0 },
	{ start: 0, stay: 0, fade: 8, never: 0 },
	{ start: 10, stay: 10, fade: 10, never: 0 }
])('the place of each dot gives its value back: %o', (settings) => {
	const { handles } = drawEnvelope(settings, 420, 150, 22);
	for (const handle of ['start', 'stay', 'fade'] as Handle[]) {
		expect(valueAt(handle, handles[handle], settings, 420, 150, 22)).toBe(settings[handle]);
	}
});

test('the point goes up, waits while the sound stays, and goes down after the end', () => {
	const settings = { start: 5, stay: 5, fade: 5, never: 0 };
	const at = (played: number, ended: number | null = null) =>
		playheadAt(settings, played, ended, 420, 160, 24);
	expect(at(-0.1)).toBeNull();
	expect(at(0)).toEqual({ x: 24, y: 136 });
	expect(at(0.02)!.y).toBeLessThan(136);
	const held = at(60)!;
	expect(held.y).toBeCloseTo(80);
	const falling = at(60, 0.2)!;
	expect(falling.x).toBeGreaterThan(held.x);
	expect(falling.y).toBeGreaterThan(held.y);
	expect(at(60, 0.5)).toBeNull();
});

test('the point goes away when a sound without a flat part is over', () => {
	const settings = { start: 0, stay: 0, fade: 5, never: 0 };
	expect(playheadAt(settings, 0.2, null, 420, 160, 24)).not.toBeNull();
	expect(playheadAt(settings, 0.5, 0, 420, 160, 24)).toBeNull();
});
