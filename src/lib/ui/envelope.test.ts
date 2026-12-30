import { expect, test } from 'vitest';
import { drawEnvelope, valueAt, type Handle } from './envelope.ts';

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
