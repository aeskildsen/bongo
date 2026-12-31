import { expect, test } from 'vitest';
import {
	countsFromMiddle,
	parseLine,
	placeOfNumber,
	splitExtra,
	readNumber,
	spliceNumbers,
	withStep,
	writeBeats
} from './line.ts';

test.each([
	['beat x--x', [1, null, null, 1], null],
	['beat X--- -x', [1, null, null, null, null, 1], null],
	['beat', [], null],
	['beat x- echo 1', [1, null], 'echo'],
	['steps 48 - 60', [48, null, 60], null],
	['steps 48,60,-', [48, 60, null], null],
	['steps 48 — −5', [48, null, -5], null],
	['random 48,72', [48, 72], null],
	['wait 0,5', [0.5], null],
	['wait 0,5,', [0.5], null],
	['beat 10,0 x', [1, null, null, 1], null]
])('"%s" is read as steps', (text, numbers, extra) => {
	expect(parseLine(text)).toMatchObject({ numbers, extra });
});

test.each([
	['beat x---', 1, 'x', 'beat xx--'],
	['beat x--- x---', 4, '-', 'beat x--- ----'],
	['beat x--- x---', 8, '-', 'beat x--- x----'],
	['beat x--- x', 4, '', 'beat x---'],
	['beat', 0, 'x', 'beat x'],
	['beat x- echo', 2, 'x', 'beat x-x echo']
] as const)('"%s" with step %i as "%s" is "%s"', (text, index, step, after) => {
	expect(withStep(text, index, step)).toBe(after);
});

test.each([
	['echo 1/2 3/4', 0, 1, ['1'], 'echo 1 3/4'],
	['echo 1/2 3/4', 1, 1, [], 'echo 1/2'],
	['echo', 0, 1, ['1/2'], 'echo 1/2'],
	['echo dirt', 0, 1, ['1/2'], 'echo 1/2 dirt']
])('"%s" from %i without %i and with %j is "%s"', (text, index, remove, added, after) => {
	expect(spliceNumbers(text, index, remove, ...added)).toBe(after);
});

test('a number of beats is the same after a person reads and writes it', () => {
	for (let beats = 1 / 8; beats <= 4; beats += 1 / 8) {
		expect(readNumber(writeBeats(beats))).toBe(beats);
	}
	expect(writeBeats(0.75)).toBe('3/4');
	expect(writeBeats(2)).toBe('2');
});

test('the place of a number is correct when commas are between the numbers', () => {
	expect(placeOfNumber('steps 48, 60,55', 1)).toEqual({ start: 10, length: 2 });
	expect(placeOfNumber('steps 48, 60,55', 2)).toEqual({ start: 13, length: 2 });
});

test('only a row where all notes are small counts from the key in the middle', () => {
	expect(countsFromMiddle([0, 4, null, 7])).toBe(true);
	expect(countsFromMiddle([0, 48])).toBe(false);
	expect(countsFromMiddle([null, null])).toBe(false);
});

test.each([
	['steps 48, 60, Echo 1/2', ['steps 48, 60', 'Echo 1/2']],
	['beat x- saw', ['beat x-', 'saw']],
	['saw 3', ['saw 3', '']]
])('"%s" goes on two lines as %j', (text, lines) => {
	expect(splitExtra(text)).toEqual(lines);
});
