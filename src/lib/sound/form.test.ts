import { expect, test } from 'vitest';
import { boostOf, heightAt, partOf } from './form.ts';

const PLACES = [0, 0.25, 0.5, 0.75, 1];
const heights = (form: number) => PLACES.map((place) => heightAt(form, place));
const all = { place: 0, end: 10 };

test('the form in the middle changes nothing', () => {
	expect(heights(5)).toEqual([1, 1, 1, 1, 1]);
	expect(boostOf([0.2, 1, 0.5], all, 5)).toBe(1);
});

test('a low form starts loud and falls, and a lower one falls faster', () => {
	for (const form of [0, 1, 2, 3, 4]) {
		expect(heightAt(form, 0)).toBe(1);
		expect(heightAt(form, 0.5)).toBeLessThan(heightAt(form + 1, 0.5));
	}
	expect(heightAt(0, 0.25)).toBeLessThan(0.001);
});

test('a high form starts from nothing and becomes full', () => {
	for (const form of [6, 7, 8, 9, 10]) {
		expect(heightAt(form, 0)).toBe(0);
		expect(heightAt(form, 1)).toBe(1);
		expect(heightAt(form, 0.1)).toBeLessThan(heightAt(form - 1, 0.1));
	}
});

test('a quieter form gets a boost, with a limit', () => {
	const even = Array.from({ length: 100 }, () => 1);
	const kick = even.map((_, i) => Math.exp(-i / 5));
	expect(boostOf(even, all, 2)).toBeGreaterThan(1.2);
	for (const form of [0, 2, 8, 10]) {
		for (const peaks of [even, kick]) {
			const boost = boostOf(peaks, all, form);
			expect(boost).toBeGreaterThanOrEqual(1);
			expect(boost).toBeLessThanOrEqual(8);
			const loudest = Math.max(...peaks.map((p, i) => p * heightAt(form, (i + 0.5) / 100)));
			expect(loudest * boost).toBeLessThanOrEqual(1.5001);
		}
	}
	expect(boostOf(even.fill(0), all, 0)).toBe(1);
});

test('the part always has a length', () => {
	expect(partOf({ place: 10, end: 0 })).toEqual({ place: 9.8, end: 10 });
	expect(partOf({ place: 3, end: 1 })).toEqual({ place: 3, end: 3.2 });
});
