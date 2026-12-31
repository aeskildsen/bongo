import { readdirSync } from 'node:fs';
import { expect, test } from 'vitest';
import {
	groupOf,
	isOwn,
	newOwnName,
	ownNumber,
	SAMPLE_GROUPS,
	sampleLabel,
	sampleOf
} from './samples.ts';

const all = Object.values(SAMPLE_GROUPS).flat();

test('the groups have each sound of the engine package once', () => {
	const files = readdirSync('node_modules/flux-engine/dist/samples')
		.filter((file) => file.endsWith('.flac'))
		.map((file) => file.replace('.flac', ''));
	expect([...all].sort()).toEqual(files.sort());
});

test('two sounds in a group never have the same name on the screen', () => {
	for (const names of Object.values(SAMPLE_GROUPS)) {
		expect(new Set(names.map(sampleLabel)).size).toBe(names.length);
	}
	expect(sampleLabel('drum_heavy_kick')).toBe('heavy kick');
	expect(sampleLabel('mehackit_robot1')).toBe('mehackit robot 1');
});

test('an unknown name gives the first sound, and never a different address', () => {
	expect(sampleOf('../../secret')).toBe('elec_bell');
	expect(sampleOf('constructor')).toBe('elec_bell');
	expect(groupOf(undefined)).toBe('electric');
});

test('a recording has its own group and the next free number', () => {
	const first = newOwnName('own', []);
	const next = newOwnName('file', [first, 'own:7-0123abcd']);
	expect([first, next].map(ownNumber)).toEqual([1, 8]);
	expect(sampleOf(next)).toBe(next);
	expect(groupOf(next)).toBe('own');
	expect(isOwn('own:../../secret')).toBe(false);
	expect(isOwn('misc_crow')).toBe(false);
});
