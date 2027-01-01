import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { box, isLoud, isSilent, open, patch, take } from './helpers.ts';

const line = async (page: Page) => (await patch(page)).boxes[3].lines[0];
const wave = (page: Page) => page.locator('[data-waveform]');
const edge = (page: Page, name: string) => wave(page).getByRole('slider', { name });
/** Where a value from 0 to 10 is on the screen. */
async function at(page: Page, value: number) {
	const { x, y, width, height } = (await wave(page).boundingBox())!;
	return [x + ((24 + (value / 10) * 372) / 420) * width, y + height * 0.4] as const;
}

test.beforeEach(async ({ page }) => {
	await open(page);
	await take(page, 'Sample');
	await box(page, 'Sample').getByRole('button', { name: 'Åbn Sample' }).click();
	await page.getByRole('button', { name: 'loops', exact: true }).click();
	await page.getByRole('button', { name: 'amen', exact: true }).click();
	await page.getByRole('button', { name: 'Indstillinger for sample' }).click();
	await expect(wave(page)).toHaveAttribute('data-waveform', 'ready');
});

test('a click moves the nearest end, a drag moves it farther, and undo goes back', async ({
	page
}) => {
	await page.mouse.click(...(await at(page, 3)));
	await expect.poll(async () => (await line(page)).text).toBe('sample 3');
	await isLoud(page);
	await page.mouse.move(...(await at(page, 9)));
	await page.mouse.down();
	await page.mouse.move(...(await at(page, 7)), { steps: 4 });
	await page.mouse.up();
	await expect.poll(async () => (await line(page)).settings.end).toBe(7);
	await page.getByRole('button', { name: 'Fortryd' }).click();
	await expect(edge(page, 'slut')).toHaveAttribute('aria-valuenow', '10');
});

test('the ends work with only the keyboard, and do not pass each other', async ({ page }) => {
	await edge(page, 'start').focus();
	await page.keyboard.press('ArrowRight');
	await expect.poll(async () => (await line(page)).text).toBe('sample 0.1');
	for (let i = 0; i < 12; i++) await page.keyboard.press('PageUp');
	await expect.poll(async () => (await line(page)).text).toBe('sample 9.8');
	await edge(page, 'slut').focus();
	await page.keyboard.press('PageDown');
	await expect(edge(page, 'slut')).toHaveAttribute('aria-valuenow', '10');
});

test('a line follows the sound, and a new sound has its whole length', async ({ page }) => {
	await page.mouse.click(...(await at(page, 2)));
	await expect(wave(page).locator('[data-now]').first()).toBeAttached();
	await expect(wave(page).locator('[data-now]')).toHaveCount(0);
	await page.getByRole('button', { name: 'breakbeat', exact: true }).click();
	await expect.poll(async () => (await line(page)).text).toBe('sample 0');
	const { violations } = await new AxeBuilder({ page })
		.include('[aria-label="Opskrift"]')
		.analyze();
	expect(violations.map(({ id }) => id)).toEqual([]);
});

test('the form changes the picture and the sound, also from the keyboard', async ({ page }) => {
	const heard = () => wave(page).locator('[data-heard]').getAttribute('d');
	const before = await heard();
	await page.getByRole('slider', { name: 'form' }).focus();
	for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowLeft');
	await isLoud(page);
	await expect.poll(async () => (await line(page)).settings.form).toBe(2);
	expect(await heard()).not.toBe(before);
});

test('a sound plays again and again until a person chooses a different way', async ({ page }) => {
	const way = (name: string) =>
		page.getByRole('group', { name: 'Sådan spiller lyden' }).getByRole('button', { name });
	await expect(way('hele lyden')).toHaveAttribute('aria-pressed', 'true');
	await way('igen og igen').click();
	// The sound is shorter than this, so only a repeat is loud after it.
	await page.waitForTimeout(3000);
	await isLoud(page);
	await way('mens du holder').click();
	await isSilent(page);
	await expect.poll(async () => (await line(page)).settings.play).toBe(1);
});
