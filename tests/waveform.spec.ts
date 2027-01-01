import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { box, isLoud, open, patch, take } from './helpers.ts';

const line = async (page: Page) => (await patch(page)).boxes[3].lines[0];
const wave = (page: Page) => page.locator('[data-waveform]');
const edge = (page: Page, name: string) => wave(page).getByRole('slider', { name });
/** Where a value from 0 to 10 is on the screen. */
async function at(page: Page, value: number) {
	await wave(page).scrollIntoViewIfNeeded();
	const { x, y, width, height } = (await wave(page).boundingBox())!;
	return [x + ((24 + (value / 10) * 372) / 420) * width, y + height * 0.4] as const;
}

test.beforeEach(async ({ page }) => {
	await open(page);
	await take(page, 'Sample');
	await box(page, 'Sample').getByRole('button', { name: 'Åbn Sample' }).click();
	await page.getByRole('button', { name: 'loops', exact: true }).click();
	await page.getByRole('button', { name: 'loop_amen', exact: true }).click();
	await expect(wave(page)).toHaveAttribute('data-waveform', 'ready');
	// The tests read the patch from storage, which the page writes a short time after a change.
	await expect
		.poll(async () => (await patch(page)).boxes[3]?.lines[0].text)
		.toBe('sample loop_amen');
});

test('a click moves the nearest end, a drag moves it farther, and undo goes back', async ({
	page
}) => {
	await page.mouse.click(...(await at(page, 3)));
	await expect.poll(async () => (await line(page)).settings.place).toBe(3);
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
	await expect.poll(async () => (await line(page)).settings.place).toBe(0.1);
	for (let i = 0; i < 12; i++) await page.keyboard.press('PageUp');
	await expect.poll(async () => (await line(page)).settings.place).toBe(9.8);
	await edge(page, 'slut').focus();
	await page.keyboard.press('PageDown');
	await expect(edge(page, 'slut')).toHaveAttribute('aria-valuenow', '10');
});

test('a line follows the sound, and a new sound has its whole length', async ({ page }) => {
	await page.mouse.click(...(await at(page, 2)));
	await expect(wave(page).locator('[data-now]').first()).toBeAttached();
	await expect(wave(page).locator('[data-now]')).toHaveCount(0);
	await page.getByRole('button', { name: 'loop_breakbeat', exact: true }).click();
	await expect.poll(async () => (await line(page)).settings).toEqual({});
	const { violations } = await new AxeBuilder({ page })
		.include('[aria-label="Opskrift"]')
		.analyze();
	expect(violations.map(({ id }) => id)).toEqual([]);
});

test('the form changes the picture and the sound, also from the keyboard', async ({ page }) => {
	const heard = () => wave(page).locator('[data-heard]').getAttribute('d');
	const before = await heard();
	await page.getByRole('slider', { name: 'fade' }).focus();
	for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowLeft');
	await isLoud(page);
	await expect.poll(async () => (await line(page)).settings.form).toBe(-6);
	expect(await heard()).not.toBe(before);
});

test('backwards turns the picture, keeps the same part, and one undo goes back', async ({
	page
}) => {
	const all = () => wave(page).locator('.away').getAttribute('d');
	const before = await all();
	await page.mouse.click(...(await at(page, 3)));
	await expect.poll(async () => (await line(page)).settings.place).toBe(3);
	const back = page.getByRole('checkbox', { name: 'baglæns' });
	await back.focus();
	await page.keyboard.press('Space');
	await isLoud(page);
	await expect
		.poll(async () => (await line(page)).settings)
		.toEqual({ place: 0, end: 7, reverse: 1 });
	expect(await all()).not.toBe(before);
	await page.getByRole('button', { name: 'Fortryd' }).click();
	await expect(back).not.toBeChecked();
	await expect(edge(page, 'start')).toHaveAttribute('aria-valuenow', '3');
	expect(await all()).toBe(before);
});
