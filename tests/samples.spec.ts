import { expect, test, type Page } from '@playwright/test';
import { SAMPLE_GROUP_NAMES } from '../src/lib/recipe/samples.ts';
import { box, isLoud, isSilent, level, open, patch, take } from './helpers.ts';

const sample = async (page: Page) => (await patch(page)).boxes[3]?.lines[0].sample;
const group = (page: Page, name: string) =>
	page.getByRole('group', { name: 'Vælg en lyd' }).getByRole('button', { name, exact: true });
const sounds = (page: Page, name: string) =>
	page.getByRole('group', { name, exact: true }).getByRole('button');
const stop = async (page: Page) => {
	await page.getByRole('button', { name: 'Stop', exact: true }).click();
	await isSilent(page);
};

test.beforeEach(async ({ page }) => {
	await open(page);
	await take(page, 'Sample');
	await box(page, 'Sample').getByRole('button', { name: 'Åbn Sample' }).click();
});

test('each group opens, and its first sound plays at a click', async ({ page }) => {
	const groups = page
		.getByRole('group', { name: 'Vælg en lyd' })
		.getByRole('button')
		.filter({ hasNotText: 'egne lyde' });
	await expect(groups).toHaveCount(SAMPLE_GROUP_NAMES.length);
	for (const button of await groups.all()) {
		const name = (await button.textContent())!.trim();
		await test.step(name, async () => {
			await button.click();
			const wide = await page
				.locator('.picker button')
				.evaluateAll((all) =>
					all
						.filter((one) => one.scrollWidth > one.clientWidth)
						.map((one) => one.textContent?.trim())
				);
			expect(wide, 'no text is wider than its button').toEqual([]);
			const first = sounds(page, name).first();
			// Some sounds are so short that a busy browser draws no picture of them.
			await expect(async () => {
				await first.click();
				await expect
					.poll(() => level(page), { timeout: 2000, intervals: [15] })
					.toBeGreaterThan(0.02);
			}).toPass({ timeout: 10_000 });
			await expect(first).toHaveAttribute('aria-pressed', 'true');
			await stop(page);
		});
	}
});

test('the browser gets only the sounds that a person uses, and a reload keeps the choice', async ({
	page
}) => {
	const files: string[] = [];
	page.on('request', (request) => {
		if (request.url().endsWith('.flac')) files.push(request.url().split('/').at(-1)!);
	});
	await group(page, 'sjove').click();
	await sounds(page, 'sjove').filter({ hasText: 'crow' }).click();
	await isLoud(page);
	await expect.poll(() => sample(page)).toBe('misc_crow');
	expect(files.filter((file) => file !== 'elec_bell.flac')).toEqual(['misc_crow.flac']);
	await expect(box(page, 'Sample').getByRole('slider', { name: 'crow' })).toBeVisible();
	await page.reload();
	await expect(box(page, 'Sample').getByRole('slider', { name: 'crow' })).toBeVisible();
});

test('the sounds work with only the keyboard, and undo brings the old sound back', async ({
	page
}) => {
	await group(page, 'slag').focus();
	await page.keyboard.press('Enter');
	const door = sounds(page, 'slag').filter({ hasText: 'door' });
	await door.focus();
	await page.keyboard.press('Enter');
	await isLoud(page);
	await expect.poll(() => sample(page)).toBe('perc_door');
	await page.getByRole('button', { name: 'Fortryd' }).click();
	await expect(door).toHaveAttribute('aria-pressed', 'false');
});

test('a sound that does not load gives a message, and the next try works', async ({ page }) => {
	await page.route('**/misc_crow.flac', (route) => route.abort());
	await group(page, 'sjove').click();
	const crow = sounds(page, 'sjove').filter({ hasText: 'crow' });
	await crow.click();
	await expect(page.getByRole('status')).toContainText('Lyden kunne ikke hentes');
	await page.unroute('**/misc_crow.flac');
	await page.waitForTimeout(700);
	await crow.click();
	await isLoud(page);
});
