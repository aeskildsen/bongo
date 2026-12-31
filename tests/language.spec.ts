import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { box, open, take } from './helpers.ts';

test('the language changes, stays after a reload, and keeps the patch', async ({ page }) => {
	await open(page);
	await box(page, 'Højttaler').getByRole('slider', { name: 'Lydstyrke' }).fill('7');
	await page.getByRole('combobox', { name: 'Sprog' }).selectOption('English');
	const volume = page.locator('[data-box=speaker]').getByRole('slider', { name: 'Volume' });
	await expect(volume).toHaveValue('7');
	await expect(page.locator('html')).toHaveAttribute('lang', 'en');
	await expect(page.getByRole('button', { name: '; 76' })).toBeVisible();
	// The names of the boxes are in the language of the screen.
	await take(page, 'Dice');
	await expect(page.getByRole('button', { name: 'Move Dice' })).toBeVisible();
	const { violations } = await new AxeBuilder({ page }).analyze();
	expect(violations.map(({ id }) => id)).toEqual([]);
	await page.reload();
	await expect(volume).toBeVisible();
	await page.getByRole('combobox', { name: 'Language' }).selectOption('Dansk');
	await expect(page.locator('html')).toHaveAttribute('lang', 'da');
	await expect(page.getByRole('button', { name: 'Fortryd' })).toBeVisible();
});

test('boxes follow the language until a person names them', async ({ page }) => {
	await open(page);
	await page.getByRole('button', { name: 'Åbn Lydkilde' }).click();
	const name = page.getByRole('textbox', { name: 'Maskinens navn' });
	await expect(name).toHaveAttribute('placeholder', 'Lydkilde');
	await name.fill('Monster');
	await page.getByRole('button', { name: 'Luk' }).click();
	await page.getByRole('combobox', { name: 'Sprog' }).selectOption('en');
	await expect(page.getByRole('button', { name: 'Move Keyboard' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Move Monster' })).toBeVisible();
});
