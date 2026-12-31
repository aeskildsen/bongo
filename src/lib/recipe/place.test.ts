import { expect, test } from 'vitest';
import { placeFor } from './place.ts';

test.each([
	['chord', ['saw 3', 'lowpass 4'], 0],
	['chord', ['steps 48', 'saw 3'], 1],
	['metro', ['steps 48', 'saw 3'], 0],
	['steps', ['keys 4'], 1],
	['square', ['lowpass 4'], 0],
	['square', ['metro 4', 'lowpass 4'], 1],
	['square', ['saw 3', 'lowpass 4'], 2],
	['echo', ['saw 3', 'lowpass 4'], 2],
	['saw', [], 0]
])('a new "%s" in %j goes to place %i', (word, texts, place) => {
	expect(placeFor(word, texts)).toBe(place);
});
