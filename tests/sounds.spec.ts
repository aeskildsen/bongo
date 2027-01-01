import { expect, test } from '@playwright/test';
import { WORDS } from '../src/lib/recipe/words.ts';
import { apart, isLoud, isSilent, keyboard, open, SIDES } from './helpers.ts';

const wordsIn = (category: string) =>
	Object.keys(WORDS).filter((word) => WORDS[word].category === category);

for (const [title, category, recipe] of [
	[
		'each sound',
		'make-sound',
		(word: string) => [WORDS[word].sample ? WORDS[word].example : `${word} 5`, '']
	],
	['each effect', 'change-sound', (word: string) => ['saw 3', WORDS[word].example]]
] as const) {
	test(`${title} gives sound, and stops`, async ({ page }) => {
		test.setTimeout(60_000);
		await open(page);
		await page.getByRole('button', { name: 'Åbn Lydkilde' }).click();
		for (const word of wordsIn(category)) {
			await test.step(word, async () => {
				for (const [i, text] of recipe(word).entries()) {
					await page.getByRole('textbox', { name: `Linje ${i + 1}` }).fill(text);
				}
				await keyboard(page).getByRole('button').first().focus();
				await page.keyboard.down('a');
				await isLoud(page);
				await page.keyboard.up('a');
				await page.getByRole('button', { name: 'Stop', exact: true }).click();
				await isSilent(page);
			});
		}
		expect(wordsIn(category).length).toBeGreaterThan(5);
	});
}

test('a ping pong moves the sound between the sides, and other sounds stay in the middle', async ({
	page
}) => {
	await page.addInitScript(SIDES);
	await open(page);
	await page.getByRole('button', { name: 'Åbn Lydkilde' }).click();
	const play = async () => {
		await keyboard(page).getByRole('button').first().focus();
		await page.keyboard.press('a', { delay: 100 });
		await isLoud(page);
		await isSilent(page);
	};
	await play();
	expect(await apart(page)).toBeLessThan(0.001);
	await page.getByRole('textbox', { name: 'Linje 2' }).fill('pingpong 1');
	await play();
	// The first echo comes a beat after the note, and it is silent between them.
	await expect.poll(() => apart(page)).toBeGreaterThan(0.02);
});
