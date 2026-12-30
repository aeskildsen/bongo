import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { box, isLoud, isSilent, open, patch, take } from './helpers.ts';

const text = async (page: Page, line: number) => (await patch(page)).boxes[2]?.lines[line].text;

test.beforeEach(async ({ page }) => {
	await page.setViewportSize({ width: 1366, height: 768 });
	await open(page);
});

test('squares turn the steps of a rhythm on and off, by mouse and keyboard', async ({ page }) => {
	await take(page, 'Beat');
	const beat = box(page, 'Rytme');
	const second = beat.getByRole('button', { name: 'Trin 2', exact: true });
	await second.click();
	await expect(second).toHaveAttribute('aria-pressed', 'true');
	await expect.poll(() => text(page, 1)).toBe('beat xx--x---');
	await page.keyboard.press('ArrowRight');
	await page.keyboard.press('Space');
	await expect.poll(() => text(page, 1)).toBe('beat xxx-x---');
	await beat.getByRole('button', { name: 'Et trin mere' }).click();
	await expect.poll(() => text(page, 1)).toBe('beat xxx-x----');
	await beat.getByRole('button', { name: 'Et trin mindre' }).click();
	await beat.getByRole('button', { name: 'Et trin mindre' }).click();
	await expect.poll(() => text(page, 1)).toBe('beat xxx-x--');
	await page.getByRole('button', { name: 'Fortryd' }).click();
	await expect.poll(() => text(page, 1)).toBe('beat xxx-x---');
});

test('a rhythm plays a drum, and the step that plays has a light', async ({ page }) => {
	await take(page, 'Beat');
	await take(page, 'Kick');
	const beat = box(page, 'Rytme');
	await beat.locator('[data-port]').last().click();
	await box(page, 'Stortromme').locator('[data-port]').first().click();
	await expect.poll(async () => (await patch(page)).cables.length).toBe(3);
	await box(page, 'Stortromme').locator('[data-port]').last().click();
	await box(page, 'Højttaler').locator('[data-port]').first().click();
	await expect.poll(async () => (await patch(page)).cables.length).toBe(4);
	await page.getByRole('button', { name: 'Start', exact: true }).click();
	await isLoud(page);
	await expect(beat.locator('.now')).toHaveCount(1);
	await page.getByRole('button', { name: 'Stop', exact: true }).click();
	await isSilent(page);
});

test('echoes: add, move and remove with the mouse', async ({ page }) => {
	await take(page, 'Echo');
	const echo = box(page, 'Ekko');
	const { x, y, width, height } = (await echo.locator('svg[viewBox="0 0 268 96"]').boundingBox())!;
	const before = await echo.boundingBox();
	const place = (beats: number) => x + ((16 + (beats / 2) * 236) / 268) * width;
	await page.mouse.click(place(1.5), y + height * 0.8);
	await expect.poll(() => text(page, 0)).toBe('echo 1/2 3/4 3/2');
	const first = (await echo.getByRole('slider', { name: 'Ekko 1' }).locator('.dot').boundingBox())!;
	await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2);
	await page.mouse.down();
	await page.mouse.move(place(1), first.y, { steps: 5 });
	await page.mouse.up();
	await expect.poll(() => text(page, 0)).toBe('echo 1 3/4 3/2');
	expect(await echo.boundingBox()).toEqual(before);
	await echo.getByRole('button', { name: 'Flyt ekko 1 senere' }).click();
	await expect.poll(() => text(page, 0)).toBe('echo 9/8 3/4 3/2');
	await echo.getByRole('button', { name: 'Fjern ekko 1' }).click();
	await expect.poll(() => text(page, 0)).toBe('echo 3/4 3/2');
});

test('echoes: add, move and remove with only the keyboard', async ({ page }) => {
	await take(page, 'Echo');
	const echo = box(page, 'Ekko');
	await echo.getByRole('button', { name: 'Nyt ekko' }).press('Enter');
	await expect.poll(() => text(page, 0)).toBe('echo 1/2 3/4 1');
	await echo.getByRole('slider', { name: 'Ekko 3' }).press('ArrowRight');
	await expect.poll(() => text(page, 0)).toBe('echo 1/2 3/4 9/8');
	await page.keyboard.press('Delete');
	await expect.poll(() => text(page, 0)).toBe('echo 1/2 3/4');
	await expect(echo.getByRole('slider', { name: 'Ekko 2' })).toBeFocused();
});

test('axe finds no problems in the editors', async ({ page }) => {
	await take(page, 'Beat');
	await take(page, 'Echo');
	await page.getByRole('button', { name: 'Åbn Rytme' }).click();
	const { violations } = await new AxeBuilder({ page })
		.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
		.options({ rules: { 'target-size': { enabled: true } } })
		.analyze();
	expect(violations.map(({ id, nodes }) => [id, nodes.map((node) => node.html)])).toEqual([]);
});
