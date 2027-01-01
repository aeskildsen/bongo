import { readdirSync } from 'node:fs';
import { expect, test } from 'vitest';
import {
	groupOf,
	isOwn,
	ownNameFor,
	ownNumber,
	SAMPLE_GROUPS,
	partsOfName,
	sampleOf
} from './samples.ts';
import { parseLine } from './line.ts';
import { suggestSamples } from './suggest.ts';

const all = Object.values(SAMPLE_GROUPS).flat();

test('the groups have each sound of the engine package once', () => {
	const files = readdirSync('node_modules/flux-engine/dist/samples')
		.filter((file) => file.endsWith('.flac'))
		.map((file) => file.replace('.flac', ''));
	expect([...all].sort()).toEqual(files.sort());
});

test('a name has the part that tells it from the others', () => {
	expect(partsOfName('drum_heavy_kick')).toEqual(['drum_', 'heavy_kick']);
	expect(partsOfName('own_3')).toEqual(['own_', '3']);
	for (const name of all) expect(partsOfName(name)[1]).not.toBe('');
});

test('an unknown name gives the first sound, and never a different address', () => {
	expect(sampleOf('../../secret')).toBe('elec_bell');
	expect(sampleOf('constructor')).toBe('elec_bell');
	expect(groupOf(undefined)).toBe('electric');
});

test('a sound of a person has a name that fits in a line', () => {
	expect(ownNameFor('Min hund (2)', [])).toBe('own_min_hund_2');
	expect(ownNameFor('Blå  ræv', [])).toBe('own_blå_ræv');
	expect(ownNameFor('hund', ['own_hund', 'own_hund_2'])).toBe('own_hund_3');
	expect(ownNameFor('7', ['own_7'])).toBe('own_file_7');
	expect(ownNameFor('!!!', [])).toBe('own_file');
	for (const title of ['Min hund', '7', '!!!', 'a,b', '-x-']) {
		const name = ownNameFor(title, []);
		expect(isOwn(name)).toBe(true);
		expect(ownNumber(name)).toBe(0);
		expect(groupOf(name)).toBe('own');
		expect(parseLine(`sample ${name}`).sample).toBe(name);
	}
	expect(ownNumber('own_12')).toBe(12);
	expect(isOwn('own_../secret')).toBe(false);
	expect(isOwn('misc_crow')).toBe(false);
});

test('a name that is almost right gives the names that it can be', () => {
	expect(suggestSamples('amen')).toEqual(['loop_amen', 'loop_amen_full']);
	expect(suggestSamples('heavy_kick')[0]).toBe('drum_heavy_kick');
	expect(suggestSamples('misc_crov')[0]).toBe('misc_crow');
	expect(suggestSamples('own_dgo', ['own_dog'])[0]).toBe('own_dog');
	expect(suggestSamples('qqqqqqq')).toEqual([]);
});
