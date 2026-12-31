import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import settings from '../../project.inlang/settings.json';
import da from '../../messages/da.json';
import en from '../../messages/en.json';
import { WORDS } from './recipe/words.ts';
import { WORD_ICONS, WORD_PATHS } from './ui/pictures.ts';

test('Danish and English have the same messages', () => {
	expect(Object.keys(en).sort()).toEqual(Object.keys(da).sort());
});

test('a sentence has 12 words at most (design rule 6)', () => {
	for (const text of [...Object.values(da), ...Object.values(en)]) {
		for (const sentence of text.split(/[.!?]/)) {
			expect(sentence.trim().split(/\s+/).length, sentence).toBeLessThanOrEqual(12);
		}
	}
});

test('each word of the recipes has a help text, a short text and one picture', () => {
	for (const word of Object.keys(WORDS)) {
		expect(da, word).toHaveProperty(`word_${word}`);
		expect(da, word).toHaveProperty(`short_${word}`);
		expect(word in WORD_ICONS, word).not.toBe(word in WORD_PATHS);
	}
});

/** A file can leave out a text that has no translation yet. The page then shows the Danish text. */
test('each language of the site has a file, and each file is a language of the site', () => {
	const files = readdirSync('messages').map((file) => file.replace('.json', ''));
	expect(files.sort()).toEqual([...settings.locales].sort());
});

test('a translation has the same {names} as the English text', () => {
	const names = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
	for (const locale of settings.locales) {
		const messages: Record<string, string> = JSON.parse(
			readFileSync(`messages/${locale}.json`, 'utf8')
		);
		for (const [key, text] of Object.entries(messages)) {
			// An empty text makes an empty button. A text without a translation must not be in the file.
			expect(text.trim(), `${locale}: ${key}`).not.toBe('');
			expect(names(text), `${locale}: ${key}`).toEqual(names(en[key as keyof typeof en]));
		}
	}
});
