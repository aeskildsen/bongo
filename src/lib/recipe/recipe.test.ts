import { describe, expect, test } from 'vitest';
import { newBox } from '../patch/patch.ts';
import { parseLine, placeOfNumber, readNumber, valuesOf, withNumber } from './line.ts';
import { readRecipe, type LastWords } from './recipe.ts';
import { WORDS } from './words.ts';

const read = (...lines: string[]) => {
	const box = newBox('', lines, 0, 0);
	const recipe = readRecipe(box);
	// Tests use the line numbers in place of the names.
	const name = (id: string) => {
		const i = box.lines.findIndex((line) => line.id === id);
		return i < 0 ? id.replace(`${box.id}:`, '') : i;
	};
	return {
		...recipe,
		links: recipe.links.map((link) => link.map(name)),
		hints: Object.fromEntries([...recipe.hints].map(([id, hint]) => [name(id), hint.kind]))
	};
};

describe('a line', () => {
	test('reads fractions, decimals with a point or a comma, and rests', () => {
		expect(['1/2', '0.5', '0,5', '-3'].map(readNumber)).toEqual([0.5, 0.5, 0.5, -3]);
		expect(['1/0', 'x', '', '1e3'].map(readNumber)).toEqual([null, null, null, null]);
		expect(parseLine(' Steps 48 - 60 ').numbers).toEqual([48, null, 60]);
	});

	test('keeps numbers inside their limits', () => {
		expect(valuesOf({ word: 'saw', numbers: [99], settings: { fade: -4 } })).toMatchObject({
			amount: 10,
			fade: 0
		});
	});

	test('gets a new number without other changes', () => {
		expect(withNumber('random 40 80', 1, 70)).toBe('random 40 70');
		expect(withNumber('saw', 0, 3)).toBe('saw 3');
	});

	test('tells where each number is in the text', () => {
		expect(placeOfNumber(' steps 48  - 60', 0)).toEqual({ start: 7, length: 2 });
		expect(placeOfNumber(' steps 48  - 60', 2)).toEqual({ start: 13, length: 2 });
		expect(placeOfNumber('steps 48', 1)).toBeNull();
	});

	test('of each example is correct', () => {
		for (const [name, word] of Object.entries(WORDS)) {
			expect(parseLine(word.example)).toMatchObject({ word: name, extra: null });
		}
	});
});

describe('a recipe', () => {
	test('gets sockets from what its lines need', () => {
		expect(read('keys 4')).toMatchObject({ takes: [], gives: 'notes' });
		expect(read('saw 3', 'lowpass 4')).toMatchObject({ takes: ['notes'], gives: 'sound' });
		expect(read('echo 1/2')).toMatchObject({ takes: ['sound'], gives: 'sound' });
		expect(read('metro 4', 'kick 5')).toMatchObject({ takes: [], gives: 'sound' });
		expect(read('')).toMatchObject({ takes: [], gives: null });
	});

	test('adds sounds, and changes everything above', () => {
		expect(read('saw 3', 'sine 2', 'room 4').links).toEqual([
			['in:notes', 0],
			['in:notes', 1],
			[0, 2],
			[1, 2],
			[2, 'out']
		]);
	});

	test('tells what is wrong, at the line that has it', () => {
		expect(read('sew 3').hints).toEqual({ 0: 'unknown-word' });
		expect(read('sample loop_ame').hints).toEqual({ 0: 'unknown-sample' });
		expect(read('sample loop_amen', 'sample').hints).toEqual({ 1: 'second-sound' });
		expect(read('saw 3 echo').hints).toEqual({ 0: 'extra-word' });
		expect(read('saw 3', 'sine 3').hints).toEqual({ 1: 'second-sound' });
		expect(read('saw 3', 'metro 4').hints).toEqual({ 1: 'unused-notes' });
	});

	test('tells which lines have a number that a line below replaces', () => {
		const replaced = (...lines: string[]) =>
			Object.entries(read(...lines).hints)
				.filter(([, kind]) => kind === 'replaced')
				.map(([i]) => Number(i));
		expect(replaced('chance 10', 'steps 48 60', 'steps 43', 'random 48 84', 'penta')).toEqual([
			1, 2
		]);
		expect(replaced('up 7', 'penta', 'chance 5', 'random 48 84')).toEqual([0, 1]);
		// These lines stop notes, or make more of them.
		expect(replaced('steps 48 -', 'steps', 'chord 0 4', 'random 48 84')).toEqual([]);
		// The sound uses the number before it changes.
		expect(replaced('steps 48 60', 'saw 3', 'random 48 84', 'up 7')).not.toContain(0);
		expect(replaced('random 48 84', 'steps 48 -')).toEqual([0]);
		expect(replaced('random 48 84', 'penta', 'saw 3')).toEqual([]);
	});

	test('keeps its sockets while a person types a word', () => {
		const box = newBox('', ['saw 3'], 0, 0);
		const words: LastWords = new Map();
		readRecipe(box, words);
		box.lines[0].text = 'sa';
		expect(readRecipe(box, words)).toMatchObject({ takes: ['notes'], gives: 'sound', lines: [] });
		box.lines[0].text = '';
		expect(readRecipe(box, words)).toMatchObject({ takes: [], gives: null });
	});
});
