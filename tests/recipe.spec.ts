import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { box, isLoud, isSilent, keyboard, open, patch, SOON } from './helpers.ts';

const line = (page: Page, number: number) => page.getByRole('textbox', { name: `Linje ${number}` });
const lines = async (page: Page) =>
	(await patch(page)).boxes[1].lines.map(({ text }: { text: string }) => text);

test.beforeEach(async ({ page }) => {
	await page.setViewportSize({ width: 1366, height: 768 });
	await open(page);
	await page.getByRole('button', { name: 'Åbn Lydkilde' }).press('Enter');
	await expect(line(page, 1)).toBeFocused();
});

test('write, move and remove lines with only the keyboard', async ({ page }) => {
	await page.keyboard.press('Enter');
	await page.keyboard.type('echo 1/2');
	await expect.poll(() => lines(page)).toEqual(['saw 3', 'echo 1/2', 'lowpass 4']);
	await page.keyboard.press('Alt+ArrowDown');
	await expect.poll(() => lines(page)).toEqual(['saw 3', 'lowpass 4', 'echo 1/2']);
	await expect(line(page, 3)).toBeFocused();
	for (let i = 0; i < 9; i++) await page.keyboard.press('Backspace');
	await expect.poll(() => lines(page)).toEqual(['saw 3', 'lowpass 4']);
	await expect(line(page, 2)).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('button', { name: 'Åbn Lydkilde' })).toBeFocused();
});

const add = (page: Page) => page.getByRole('button', { name: 'Ny linje' });
const card = (page: Page, word: string) =>
	page.getByRole('tabpanel').getByRole('button', { name: word });

const other = (page: Page, number: number) =>
	page.getByRole('button', { name: `Vælg et andet ord på linje ${number}` });

test('choose a word while you play, and then a different one', async ({ page }) => {
	const key = keyboard(page).getByRole('button').first();
	await key.click();
	await add(page).click();
	await expect(page.getByRole('tab', { name: 'Effekter' })).toHaveAttribute(
		'aria-selected',
		'true'
	);
	await card(page, 'dirt').click();
	await expect(page.getByRole('tabpanel')).toHaveCount(0);
	await expect.poll(() => lines(page)).toEqual(['saw 3', 'lowpass 4', 'dirt 5']);
	await expect(key).toBeFocused();
	await page.keyboard.down('a');
	await isLoud(page);
	await page.keyboard.up('a');
	await other(page, 3).click();
	await expect(card(page, 'dirt')).toHaveAttribute('aria-pressed', 'true');
	await card(page, 'crush').click();
	await expect.poll(() => lines(page)).toEqual(['saw 3', 'lowpass 4', 'crush 5']);
	await page.getByRole('button', { name: 'Fortryd' }).click();
	await expect.poll(() => lines(page)).toEqual(['saw 3', 'lowpass 4', 'dirt 5']);
	await add(page).click();
	await page.getByRole('button', { name: 'Skjul ordene' }).click();
	await expect(page.getByRole('tabpanel')).toHaveCount(0);
	expect(await lines(page)).toHaveLength(3);
});

test('change the word of a line with only the keyboard, and keep its amount', async ({ page }) => {
	await other(page, 1).focus();
	await page.keyboard.press('Enter');
	await expect(card(page, 'saw')).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('tabpanel')).toHaveCount(0);
	await expect(line(page, 1)).toBeFocused();
	await other(page, 1).press('Enter');
	await expect(card(page, 'saw')).toBeFocused();
	await page.keyboard.press('Tab');
	await page.keyboard.press('Enter');
	await expect.poll(() => lines(page)).toEqual(['square 3', 'lowpass 4']);
	await expect(line(page, 1)).toBeFocused();
});

test('a new line can go between two lines', async ({ page }) => {
	await page.getByRole('listitem').first().hover();
	await page.getByRole('button', { name: 'Indsæt efter linje 1' }).click();
	await card(page, 'dirt').click();
	await expect.poll(() => lines(page)).toEqual(['saw 3', 'dirt 5', 'lowpass 4']);
	await page.getByRole('button', { name: 'Fortryd' }).click();
	await expect.poll(() => lines(page)).toEqual(['saw 3', 'lowpass 4']);
});

test('lines move with a drag, and with clicks', async ({ page }) => {
	const grip = page.getByRole('button', { name: 'Flyt linje 1' });
	const from = (await grip.boundingBox())!;
	const to = (await page.getByRole('button', { name: 'Flyt linje 2' }).boundingBox())!;
	await page.mouse.move(from.x + 20, from.y + 20);
	await page.mouse.down();
	await page.mouse.move(to.x + 20, to.y + 30, { steps: 6 });
	await page.mouse.up();
	await expect.poll(() => lines(page)).toEqual(['lowpass 4', 'saw 3']);
	await page.getByRole('button', { name: 'Flyt linje 2' }).click();
	await page.getByRole('button', { name: 'Flyt op' }).click();
	await expect.poll(() => lines(page)).toEqual(['saw 3', 'lowpass 4']);
});

test('a wrong word shows what to do, and the rest still plays', async ({ page }) => {
	await line(page, 2).fill('lowpas 4');
	await line(page, 1).focus();
	const row = page.getByRole('listitem').nth(1);
	await expect(row).toContainText('Jeg kender ikke ordet "lowpas".');
	await expect(line(page, 2)).toHaveAttribute('aria-invalid', 'true');
	await keyboard(page).getByRole('button').first().focus();
	await page.keyboard.down('a');
	await isLoud(page);
	await page.keyboard.up('a');
	await row.getByRole('button', { name: 'lowpass' }).click();
	await expect.poll(() => lines(page)).toEqual(['saw 3', 'lowpass 4']);
	await line(page, 1).fill('saw 3 echo 1/4');
	await page.getByRole('button', { name: 'Giv "echo" sin egen linje' }).click();
	await expect.poll(() => lines(page)).toEqual(['saw 3', 'echo 1/4', 'lowpass 4']);
});

test('the envelope changes with a drag and with the arrow keys', async ({ page }) => {
	const settings = async () => (await patch(page)).boxes[1].lines[0].settings;
	await page.getByRole('button', { name: 'Indstillinger for saw' }).click();
	const attack = page.getByRole('slider', { name: 'attack' });
	await attack.scrollIntoViewIfNeeded();
	const { x, y, width, height } = (await attack.boundingBox())!;
	await page.mouse.move(x + width / 2, y + height / 2);
	await page.mouse.down();
	await page.mouse.move(x + width / 2 + 40, y + height / 2, { steps: 5 });
	await page.mouse.up();
	await expect.poll(async () => (await settings()).start).toBeGreaterThan(4);
	await page.getByRole('slider', { name: 'sustain' }).press('ArrowUp');
	await expect.poll(async () => (await settings()).stay).toBe(6.5);
});

test('a point runs along the envelope while a sound plays, and the sound moves its lane', async ({
	page
}) => {
	await page.getByRole('button', { name: 'Indstillinger for saw' }).click();
	const point = page.locator('[data-playhead]');
	const lane = page.locator('[data-lane]').first();
	await expect(point).toHaveCount(0);
	const still = await lane.getAttribute('d');
	await keyboard(page).getByRole('button').first().focus();
	await page.keyboard.down('a');
	await expect(point).toHaveCount(1);
	await expect.poll(() => lane.getAttribute('d')).not.toBe(still);
	await page.keyboard.up('a');
	await expect(point).toHaveCount(0);
});

test('a sound that never ends stops when you say so', async ({ page }) => {
	await page.getByRole('button', { name: 'Indstillinger for saw' }).click();
	const never = page.getByRole('checkbox', { name: 'stopper aldrig' });
	await never.check();
	await keyboard(page).getByRole('button').first().press('a');
	await isLoud(page);
	await page.waitForTimeout(1200);
	await isLoud(page);
	await never.uncheck();
	await isSilent(page);
});

test('the sockets follow the recipe, and a cable that comes loose says so', async ({ page }) => {
	await line(page, 1).fill('steps 48 60');
	await line(page, 2).fill('');
	await line(page, 1).focus();
	await expect(page.getByRole('status')).toHaveText('Kablet fra Lydkilde til Højttaler er løst.');
	await line(page, 1).fill('sine 4');
	await expect(page.locator('path.loose')).toHaveCount(0);
	expect((await patch(page)).cables).toHaveLength(2);
});

test('the recipe has the sockets of its box, and shows the data on its way', async ({ page }) => {
	const recipe = page.getByRole('region', { name: 'Opskrift' });
	await expect(recipe.locator('.socket.notes')).toHaveCount(1);
	await expect(recipe.locator('.socket.sound')).toHaveCount(1);
	await keyboard(page).getByRole('button').first().focus();
	const dot = page.waitForFunction(() => document.querySelector('[data-dot]'), null, SOON);
	await page.keyboard.press('a');
	await dot;
	await line(page, 1).fill('metro 4');
	await expect(recipe.locator('.socket.notes')).toHaveCount(0);
});

test('each line shows its number, and a line without effect says why', async ({ page }) => {
	const row = (number: number) => page.getByRole('listitem').nth(number - 1);
	const hint = row(1).getByText('Uden effekt: "random" bytter tallet ud.');
	await line(page, 1).fill('steps 48 60');
	await page.keyboard.press('Enter');
	await page.keyboard.type('random 50 50');
	await expect(hint).toBeVisible();
	const bars = box(page, 'Lydkilde').locator('[data-bars]');
	await expect(bars).toHaveCount(0);
	await page.keyboard.press('Enter');
	await page.keyboard.type('saw 3');

	const light = row(1).locator('[data-step]');
	const left = async () => (await light.boundingBox())!.x;
	await keyboard(page).getByRole('button').first().focus();
	await page.keyboard.press('a');
	await expect(row(1).locator('.sign')).toHaveText('48');
	await expect(row(2).locator('.sign')).toHaveText('50');
	const first = await left();
	await page.keyboard.press('a');
	await expect(row(1).locator('.sign')).toHaveText('60');
	expect(await left()).toBeGreaterThan(first);

	await expect(hint).toBeHidden({ timeout: 10_000 });
	await row(1).hover();
	await expect(hint).toBeVisible();
	await line(page, 2).fill('chance 10');
	await expect(hint).toHaveCount(0);
	await expect(bars).toHaveCount(1);
	await expect(row(2).locator('.sign')).toHaveText('');
});

test('a new line lights up its slider on the box, and the old sliders stay still', async ({
	page
}) => {
	const slider = (name: string) =>
		box(page, 'Lydkilde').locator('div:has(> label)').filter({ hasText: name });
	const moves = (name: string) =>
		slider(name).evaluate((element) => element.getAnimations().length);
	await add(page).click();
	await card(page, 'dirt').click();
	expect(await moves('dirt')).toBe(1);
	expect(await moves('saw')).toBe(0);
	await expect.poll(() => moves('dirt')).toBe(0);
});

test('a line goes from the open box to its recipe, and the box stays in view', async ({ page }) => {
	const link = page.locator('[data-editor-line]');
	await expect(link).toHaveCount(1);
	await page.getByRole('button', { name: 'Luk' }).click();
	await expect(link).toHaveCount(0);
	// This box is at the right edge, where the recipe opens.
	await page.evaluate(() => {
		const key = `bongo:patch:${localStorage.getItem('bongo:open')}`;
		const patch = JSON.parse(localStorage.getItem(key)!);
		patch.boxes[1].x = 900;
		patch.speaker.y = 700;
		window.addEventListener('pagehide', () => localStorage.setItem(key, JSON.stringify(patch)));
	});
	await page.reload();
	await page.getByRole('button', { name: 'Åbn Lydkilde' }).click();
	await expect(link).toHaveCount(1);
	const sidesOf = async (locator: Locator) => {
		const { x, width } = (await locator.boundingBox())!;
		return { left: x, right: x + width };
	};
	const recipe = page.getByRole('region', { name: 'Opskrift' });
	await expect
		.poll(async () => (await sidesOf(box(page, 'Lydkilde'))).right - (await sidesOf(recipe)).left)
		.toBeLessThanOrEqual(0);
});

test('the other machines are darker while a recipe is open, and they still work', async ({
	page
}) => {
	const shade = page.locator('[data-shade]');
	await expect(shade).toHaveCount(1);
	const key = page.getByRole('button', { name: 'A 60' });
	const { x, y, width, height } = (await key.boundingBox())!;
	await page.mouse.move(x + width / 2, y + height - 10);
	await page.mouse.down();
	await isLoud(page);
	await page.mouse.up();
	await page.getByRole('button', { name: 'Luk' }).click();
	await expect(shade).toHaveCount(0);
});

test('a person chooses the color of a machine, and a reload keeps it', async ({ page }) => {
	const color = () =>
		box(page, 'Lydkilde')
			.locator('header')
			.evaluate((header) => getComputedStyle(header).backgroundColor);
	const before = await color();
	await page.getByRole('button', { name: 'Farve og ikon' }).press('Enter');
	await page.getByRole('button', { name: 'Grøn' }).press('Enter');
	await expect(page.getByRole('button', { name: 'Grøn' })).toHaveAttribute('aria-pressed', 'true');
	const green = await color();
	expect(green).not.toBe(before);
	await expect.poll(async () => (await patch(page)).boxes[1].color).toBe('green');
	await page.reload();
	await expect.poll(color).toBe(green);
	await page.getByRole('button', { name: 'Åbn Lydkilde' }).click();
	await page.getByRole('button', { name: 'Farve og ikon' }).click();
	await page.getByRole('button', { name: 'Automatisk farve' }).click();
	await expect.poll(color).toBe(before);
	await page.getByRole('button', { name: 'Fortryd' }).click();
	await expect.poll(color).toBe(green);
});

test('a person chooses the icon of a machine, and a reload keeps it', async ({ page }) => {
	const icon = () => box(page, 'Lydkilde').locator('.name svg').innerHTML();
	const before = await icon();
	await page.getByRole('button', { name: 'Farve og ikon' }).press('Enter');
	await page.getByRole('button', { name: 'Automatisk ikon' }).focus();
	await page.keyboard.press('ArrowRight');
	await expect(page.getByRole('button', { name: 'Kranium' })).toBeFocused();
	await page.keyboard.press('Enter');
	const skull = await icon();
	expect(skull).not.toBe(before);
	// The icon stays when the recipe changes.
	await line(page, 1).fill('kick 5');
	expect(await icon()).toBe(skull);
	await expect.poll(async () => (await patch(page)).boxes[1].icon).toBe('skull');
	await page.reload();
	await expect.poll(icon).toBe(skull);
	await page.getByRole('button', { name: 'Åbn Lydkilde' }).click();
	await page.getByRole('button', { name: 'Farve og ikon' }).click();
	await page.getByRole('button', { name: 'Automatisk ikon' }).click();
	expect(await icon()).not.toBe(skull);
	await page.getByRole('button', { name: 'Fortryd' }).click();
	await expect.poll(icon).toBe(skull);
});

test('axe finds no problems, and nothing goes outside a small screen', async ({ page }) => {
	await page.getByRole('button', { name: 'Indstillinger for saw' }).click();
	await page.getByRole('button', { name: 'Farve og ikon' }).click();
	await line(page, 2).fill('x');
	await line(page, 1).focus();
	await add(page).click();
	await page.getByRole('tab', { name: 'Input' }).click();
	await page.keyboard.press('ArrowRight');
	await expect(page.getByRole('tabpanel')).toContainText('steps');
	const { violations } = await new AxeBuilder({ page })
		.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
		.options({ rules: { 'target-size': { enabled: true } } })
		.analyze();
	expect(violations.map(({ id, nodes }) => [id, nodes.map((node) => node.html)])).toEqual([]);
	// 320 pixels is the same as a normal laptop screen at 400% zoom.
	await page.setViewportSize({ width: 320, height: 640 });
	const width = () => page.evaluate(() => document.documentElement.scrollWidth);
	await expect.poll(width).toBeLessThanOrEqual(320);
});

test('empty lines go away when the recipe closes', async ({ page }) => {
	const lines = page.locator('[data-line]');
	const texts = async () =>
		(await patch(page)).boxes[1].lines.map(({ text }: { text: string }) => text);
	const start = await lines.count();
	for (const close of ['Luk', 'Escape', 'Åbn Keyboard']) {
		await line(page, start).press('End');
		await page.keyboard.press('Enter');
		await page.keyboard.press('Enter');
		await expect(lines).toHaveCount(start + 2);
		if (close === 'Escape') await page.keyboard.press('Escape');
		else await page.getByRole('button', { name: close }).click();
		await expect.poll(texts).toEqual(['saw 3', 'lowpass 4']);
		await page.getByRole('button', { name: 'Åbn Lydkilde' }).click();
		await expect(lines).toHaveCount(start);
	}
});
