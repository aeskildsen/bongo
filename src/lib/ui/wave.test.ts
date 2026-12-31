import { expect, test } from 'vitest';
import { moved, nearest, placeNow } from './wave.ts';

const part = { place: 2, end: 6 };

test('an end does not pass the other end, and stays inside the sound', () => {
	expect(moved(part, 'place', 9)).toBe(5.8);
	expect(moved(part, 'place', -3)).toBe(0);
	expect(moved(part, 'end', 0)).toBe(2.2);
	expect(moved(part, 'end', 99)).toBe(10);
	expect(moved(part, 'end', 4.4444)).toBe(4.4);
});

test('a press moves the nearest end, also when the two are together', () => {
	expect(nearest(part, 0)).toBe('place');
	expect(nearest(part, 3.9)).toBe('place');
	expect(nearest(part, 5)).toBe('end');
	expect(nearest(part, 9)).toBe('end');
	expect(nearest({ place: 9.8, end: 10 }, 10)).toBe('end');
});

test('the line follows the sound to its end, or goes around', () => {
	expect(placeNow(part, 1, 5, false)).toBe(4);
	expect(placeNow(part, 2, 5, false)).toBeNull();
	expect(placeNow(part, 2.5, 5, true)).toBe(3);
	expect(placeNow(part, -1, 5, true)).toBeNull();
});
