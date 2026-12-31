import { expect, test } from 'vitest';
import { newBox } from '../patch/patch.ts';
import { lanesOf } from './lanes.ts';
import { readRecipe } from './recipe.ts';

/** Each line as text: "n" is data, "s" is sound. Before the "|" is from above, after it is below. */
const lanes = (...lines: string[]) => {
	const box = newBox('', lines, 0, 0);
	return lanesOf(box, readRecipe(box)).map(({ notes, sound }) =>
		[
			(notes.above ? 'n' : '') + (sound.above ? 's' : ''),
			(notes.below ? 'n' : '') + (sound.below ? 's' : '')
		].join('|')
	);
};

test('data goes in, becomes sound, and goes out', () => {
	expect(lanes('up 7', 'saw 3', 'dirt 5')).toEqual(['n|n', 'n|s', 's|s']);
});

test('a line without a word lets the lanes pass', () => {
	expect(lanes('saw 3', '', 'dirt 5')).toEqual(['n|s', 's|s', 's|s']);
});

test('two sounds use the same data', () => {
	expect(lanes('metro 4', 'kick 5', 'hat 5')).toEqual(['|n', 'n|ns', 'ns|s']);
});

test('data that no line uses goes nowhere', () => {
	expect(lanes('metro 4', 'kick 5', 'up 7')).toEqual(['|n', 'n|ns', 'ns|s']);
	expect(lanes('dirt 5', 'metro 4')).toEqual(['s|s', 's|s']);
});
