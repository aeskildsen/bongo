import { expect, test } from 'vitest';
import { heightAt, partOf } from './form.ts';

const heights = (form: number) => [0, 0.25, 0.5, 0.75, 1].map((place) => heightAt(form, place));

test('the form in the middle changes nothing', () => {
	expect(heights(0)).toEqual([1, 1, 1, 1, 1]);
});

test('each end fades over the whole sound', () => {
	expect(heights(-10)).toEqual([1, 0.75, 0.5, 0.25, 0]);
	expect(heights(10)).toEqual([0, 0.25, 0.5, 0.75, 1]);
});

test('between them, the fade is shorter, and the rest is as loud as before', () => {
	expect(heights(-5)).toEqual([1, 1, 1, 0.5, 0]);
	expect(heights(5)).toEqual([0, 0.5, 1, 1, 1]);
});

test('the part always has a length', () => {
	expect(partOf({ place: 10, end: 0 })).toEqual({ place: 9.8, end: 10 });
	expect(partOf({ place: 3, end: 1 })).toEqual({ place: 3, end: 3.2 });
});
