import { expect, test } from 'vitest';
import { suggest } from './suggest.ts';

test.each([
	['lo', 'lowpass'],
	['eko', 'echo'],
	['ecko', 'echo'],
	['kik', 'kick'],
	['metronome', 'metro'],
	['xyzzy', undefined],
	['', undefined]
])('"%s" gives %s', (typed, word) => {
	expect(suggest(typed)[0]).toBe(word);
});
