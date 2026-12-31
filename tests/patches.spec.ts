import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { box, open, patch } from './helpers.ts';

const menu = (page: Page) => page.getByRole('dialog', { name: 'Mine lyde' });
const show = (page: Page, name: string) =>
	page.getByRole('banner').getByRole('button', { name, exact: true }).click();

test.beforeEach(({ page }) => open(page));

test('make, rename and open patches, and a reload opens the last one', async ({ page }) => {
	await page.getByRole('button', { name: 'Smid Lydkilde ud' }).click();
	await show(page, 'Bongo 1');
	await menu(page).getByRole('textbox', { name: 'Navn' }).fill('Rummonster');
	await page.keyboard.press('Enter');
	await show(page, 'Rummonster');
	await menu(page).getByRole('button', { name: 'Ny', exact: true }).click();
	await expect(menu(page)).toBeHidden();
	await expect(box(page, 'Lydkilde')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Fortryd' })).toBeDisabled();

	await show(page, 'Bongo 1');
	await menu(page).getByRole('button', { name: 'Åbn Rummonster' }).click();
	await expect(box(page, 'Keyboard')).toBeVisible();
	await expect(box(page, 'Lydkilde')).toHaveCount(0);
	await page.reload();
	await expect(page.getByRole('button', { name: 'Rummonster' })).toBeVisible();
	await expect(box(page, 'Lydkilde')).toHaveCount(0);
});

test('a deleted patch can come back, also the open one', async ({ page }) => {
	await show(page, 'Bongo 1');
	await menu(page).getByRole('button', { name: 'Ny', exact: true }).click();
	await show(page, 'Bongo 2');
	await menu(page).getByRole('button', { name: 'Slet Bongo 2' }).click();
	await expect(menu(page).getByRole('status')).toContainText('Bongo 2 er slettet.');
	await expect.poll(async () => (await patch(page)).name).toBe('Bongo 1');
	// The save that waits must not bring the patch back.
	await page.waitForTimeout(400);
	const saved = () =>
		page.evaluate(() => Object.keys(localStorage).filter((key) => key.includes(':patch:')).length);
	expect(await saved()).toBe(1);
	// The row stays in place, and the patch is also in the bin when the menu opens again.
	await page.keyboard.press('Escape');
	await show(page, 'Bongo 1');
	await expect(menu(page).getByRole('heading', { name: 'Slettede lyde' })).toBeVisible();
	await menu(page).getByRole('button', { name: 'Hent Bongo 2 tilbage' }).click();
	await expect(menu(page).getByRole('listitem')).toHaveCount(2);
	expect(await saved()).toBe(2);
});

test('deleting the only patch gives a new one', async ({ page }) => {
	await page.getByRole('button', { name: 'Smid Lydkilde ud' }).click();
	await show(page, 'Bongo 1');
	await menu(page).getByRole('button', { name: 'Slet Bongo 1' }).click();
	await expect(menu(page).getByRole('textbox', { name: 'Navn' })).toHaveValue('Bongo 2');
	await page.keyboard.press('Escape');
	await expect(menu(page)).toBeHidden();
	await expect(box(page, 'Lydkilde')).toBeVisible();
});

test('the menu keeps the focus, gives it back, and passes axe', async ({ page }) => {
	await show(page, 'Bongo 1');
	const { violations } = await new AxeBuilder({ page })
		.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
		.options({ rules: { 'target-size': { enabled: true } } })
		.analyze();
	expect(violations.map(({ id, nodes }) => [id, nodes.map((node) => node.html)])).toEqual([]);
	await page.keyboard.press('Escape');
	await expect(page.getByRole('button', { name: 'Bongo 1' })).toBeFocused();
});
