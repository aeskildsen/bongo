import { expect, test } from 'vitest';
import { OTHER_WORDS, suggest } from './suggest.ts';
import { WORDS } from './words.ts';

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

test('each other word is new, and leads to a word of the recipe', () => {
	for (const [other, word] of Object.entries(OTHER_WORDS)) {
		expect(WORDS).not.toHaveProperty(other);
		expect(suggest(other)[0]).toBe(word);
	}
	expect(Object.values(OTHER_WORDS).filter((word) => !(word in WORDS))).toEqual([]);
});
