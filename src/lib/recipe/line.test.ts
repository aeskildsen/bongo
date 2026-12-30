import { expect, test } from 'vitest';
import { parseLine, readNumber, spliceNumbers, withStep, writeBeats } from './line.ts';

test.each([
	['beat x--x', [1, null, null, 1], null],
	['beat X--- -x', [1, null, null, null, null, 1], null],
	['beat', [], null],
	['beat x- echo 1', [1, null], 'echo'],
	['steps 48 - 60', [48, null, 60], null]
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
