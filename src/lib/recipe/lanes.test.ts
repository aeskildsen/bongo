import { expect, test } from 'vitest';
import { newBox } from '../patch/patch.ts';
import { dataLanes, linksOf } from './lanes.ts';
import { readRecipe } from './recipe.ts';

const box = (...lines: string[]) => newBox('', lines, 0, 0);
/** Each line as text: "^" is data from above, and "v" is data that continues below. */
const lanes = (...lines: string[]) => {
	const own = box(...lines);
	return dataLanes(own, readRecipe(own)).map(
		({ above, below }) => (above ? '^' : '') + (below ? 'v' : '')
	);
};

test('data goes from the socket to the sound that uses it', () => {
	expect(lanes('up 7', 'saw 3', 'dirt 5')).toEqual(['^v', '^', '']);
});

test('a line without a word lets the data pass', () => {
	expect(lanes('metro 4', '', 'up 7')).toEqual(['v', '^v', '^v']);
});

test('two sounds use the same data', () => {
	expect(lanes('metro 4', 'kick 5', 'hat 5')).toEqual(['v', '^v', '^']);
});

test('data that no line uses goes nowhere', () => {
	expect(lanes('dirt 5', 'metro 4')).toEqual(['', '']);
});

test('the links of the sound start at the sounds and the effects', () => {
	const own = box('metro 4', 'kick 5', 'dirt 5');
	const [, kick, dirt] = own.lines;
	expect(linksOf(own, readRecipe(own), 'sound')).toEqual([
		[kick.id, dirt.id],
		[dirt.id, `${own.id}:out`]
	]);
});
