import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { box, drag, isLoud, isSilent, middle, open, openMenu, patch, take } from './helpers.ts';
import { SHELF_NAMES } from '../src/lib/patch/shelf.ts';

const cables = async (page: Page) => (await patch(page)).cables.length;
/** The button in the top bar. A message can have one too. */
const undo = (page: Page) => page.locator('[data-undo]');

test.beforeEach(async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 1000 });
	await open(page);
});

test('a cable from a new box: drag it, remove it, undo', async ({ page }) => {
	await take(page, 'Kick');
	const kick = box(page, 'Stortromme');
	// A new sound already has a cable to the speaker.
	await page.getByRole('button', { name: 'Fjern kablet fra Stortromme til Højttaler' }).focus();
	await page.keyboard.press('Enter');
	await expect.poll(() => cables(page)).toBe(3);
	await drag(
		page,
		kick.getByRole('button', { name: 'Kabel ud af Stortromme' }),
		// Design rule 15: the cable can fall anywhere on the box.
		await middle(box(page, 'Højttaler').getByRole('meter'))
	);
	await expect.poll(() => cables(page)).toBe(4);
	await kick.getByRole('button', { name: 'Slå på Stortromme' }).click();
	await isLoud(page);
	const remove = page.getByRole('button', { name: 'Fjern kablet fra Stortromme til Højttaler' });
	await remove.focus();
	await remove.click();
	await expect.poll(() => cables(page)).toBe(3);
	await undo(page).click();
	await expect.poll(() => cables(page)).toBe(4);
});

test('the same cable with two clicks', async ({ page }) => {
	await take(page, 'Kick');
	await page.getByRole('button', { name: 'Kabel ud af Stortromme' }).click();
	await expect(page.getByRole('status')).toHaveText('Vælg, hvor kablet skal hen.');
	await page.getByRole('button', { name: 'Kabel ind i Højttaler' }).click();
	await expect(page.getByRole('status')).toHaveText('Kablet går nu fra Stortromme til Højttaler.');
	await expect.poll(() => cables(page)).toBe(4);
});

test('everything with only the keyboard', async ({ page }) => {
	const menu = page.getByRole('navigation');
	await menu.getByRole('button', { name: 'Ny maskine' }).focus();
	await page.keyboard.press('Enter');
	await expect(menu.locator('[data-kind=Empty]')).toBeFocused();
	await menu.getByRole('button', { name: 'Lydkilder' }).focus();
	await page.keyboard.press('Enter');
	await menu.getByRole('button', { name: 'Stortromme' }).focus();
	await page.keyboard.press('Enter');
	const name = page.getByRole('button', { name: 'Flyt Stortromme' });
	await expect(name).toBeFocused();
	await expect.poll(async () => (await patch(page)).boxes.length).toBe(4);
	const before = (await patch(page)).boxes[3].x;
	await page.keyboard.press('ArrowRight');
	await expect.poll(async () => (await patch(page)).boxes[3]?.x).toBeGreaterThan(before);
	const out = page.getByRole('button', { name: 'Kabel ud af Stortromme' });
	await out.focus();
	await page.keyboard.press('Enter');
	await page.getByRole('button', { name: 'Kabel ind i Højttaler' }).focus();
	await page.keyboard.press('Enter');
	await expect.poll(() => cables(page)).toBe(4);
	await page.getByRole('button', { name: 'Slet Stortromme' }).focus();
	await page.keyboard.press('Enter');
	await expect.poll(() => cables(page)).toBe(3);
	await expect(undo(page)).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(name).toBeVisible();
	await expect.poll(() => cables(page)).toBe(4);
	await page.keyboard.press('Control+Shift+Z');
	await expect(name).toBeHidden();
});

test('a box moves with a drag, and with two clicks', async ({ page }) => {
	const keyboard = box(page, 'Keyboard');
	const place = async () => (await patch(page)).boxes[0].x;
	const name = page.getByRole('button', { name: 'Flyt Keyboard' });
	const start = await middle(name);
	await drag(page, name, { x: start.x + 400, y: start.y });
	await expect.poll(place).toBe(460);
	await undo(page).click();
	await expect.poll(place).toBe(60);
	await name.click();
	await page.mouse.click(900, 500);
	await expect.poll(place).toBeGreaterThan(700);
	await expect(keyboard).toBeVisible();
	expect(await cables(page)).toBe(3);
});

test('a cable that does not fit says why', async ({ page }) => {
	await take(page, 'Metronome');
	await drag(
		page,
		page.getByRole('button', { name: 'Kabel ud af Metronom' }),
		await middle(box(page, 'Højttaler').getByRole('meter'))
	);
	await expect(page.getByRole('status')).toHaveText('Højttaler kan ikke bruge data.');
	expect((await patch(page)).cables).toHaveLength(3);
});

test('a metronome plays a drum, and Stop makes it silent', async ({ page }) => {
	await take(page, 'Metronome');
	await take(page, 'Kick');
	const connect = async (from: string, to: string) => {
		await page.getByRole('button', { name: `Kabel ud af ${from}` }).click();
		await page.getByRole('button', { name: `Kabel ind i ${to}` }).click();
	};
	await connect('Metronom', 'Stortromme');
	await connect('Stortromme', 'Højttaler');
	await page.getByRole('button', { name: 'Start' }).click();
	await isLoud(page);
	await page.getByRole('button', { name: 'Stop' }).click();
	await isSilent(page);
	await page.waitForTimeout(700);
	await isSilent(page);
});

test('letters play the keyboard, but not while a person writes', async ({ page }) => {
	const down = page.locator('.keys .down');
	await page.getByRole('button', { name: 'Start' }).focus();
	await page.keyboard.down('d');
	await expect(down).toHaveCount(1);
	await page.keyboard.up('d');
	await expect(down).toHaveCount(0);
	await page.getByRole('button', { name: 'Åbn Keyboard' }).click();
	const name = page.getByRole('textbox', { name: 'Navn' });
	await name.click();
	await page.keyboard.down('d');
	await expect(name).toHaveValue('d');
	await expect(down).toHaveCount(0);
	await page.keyboard.up('d');
});

test('a person can choose that letters play only from the piano', async ({ page }) => {
	const setting = page.getByRole('checkbox', { name: 'Bogstaverne spiller altid' });
	const down = page.locator('.keys .down');
	const menu = page.getByRole('button', { name: 'Bongo 1' });
	await menu.click();
	await setting.uncheck();
	await page.reload();
	await menu.click();
	await expect(setting).not.toBeChecked();
	await page.getByRole('button', { name: 'Luk' }).click();
	await page.getByRole('button', { name: 'Start' }).focus();
	await page.keyboard.down('d');
	await page.waitForTimeout(200);
	await expect(down).toHaveCount(0);
	await page.keyboard.up('d');
	await page.locator('.keys button').first().focus();
	await page.keyboard.down('d');
	await expect(down).toHaveCount(1);
	await page.keyboard.up('d');
});

test('things to press are large enough, and axe finds no problems', async ({ page }) => {
	await take(page, 'Kick');
	const small = await page
		.locator('button:not([role=group] button):visible')
		.evaluateAll((buttons) =>
			buttons
				.map((button) => ({ r: button.getBoundingClientRect(), text: button.ariaLabel }))
				// A row of eight steps must fit in a box, so its steps are high but not wide.
				.filter(({ r, text }) => r.height < 44 || r.width < (/^Trin \d/.test(text ?? '') ? 30 : 44))
				.map(({ text, r }) => `${text} ${r.width}x${r.height}`)
		);
	expect(small).toEqual([]);
	const { violations } = await new AxeBuilder({ page })
		.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
		.options({ rules: { 'target-size': { enabled: true } } })
		.analyze();
	expect(violations.map(({ id, nodes }) => [id, nodes.map((node) => node.html)])).toEqual([]);
});

test('nothing moves on its own when the person asks for less movement', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	const path = page.locator('path.sound').first();
	const still = await path.getAttribute('d');
	await page.keyboard.down('a');
	await isLoud(page);
	expect(await path.getAttribute('d')).toBe(still);
	await page.keyboard.up('a');
});

test('a sound cable shows its sound', async ({ page }) => {
	const path = page.locator('path.sound').first();
	const still = await path.getAttribute('d');
	await page.keyboard.down('a');
	await isLoud(page);
	await expect.poll(() => path.getAttribute('d')).not.toBe(still);
	await page.keyboard.up('a');
});

test('the keyboard plays more than one octave, and shows the note numbers', async ({ page }) => {
	const last = page.getByRole('button', { name: 'Ø 77' });
	await page.keyboard.down("'");
	await expect(last).toHaveClass(/down/);
	await isLoud(page);
	await page.keyboard.up("'");
	await page.keyboard.press('x');
	await expect(page.getByRole('button', { name: 'Ø 89' })).toBeVisible();
	await expect.poll(async () => (await patch(page)).boxes[0].lines[0].text).toBe('keys 5');
	await page.getByRole('button', { name: 'Dybere (Z)' }).click();
	await expect(last).toBeVisible();
});

test('every box from the shelf has its own face, and sounds when it can', async ({ page }) => {
	// It takes all the machines, one after the other.
	test.setTimeout(40_000);
	const names = SHELF_NAMES;
	const icons = [];
	await openMenu(page);
	for (const group of await page.locator('[data-group]').all()) {
		await group.click();
		const pictures = page.locator('#shelf-boxes svg');
		icons.push(...(await pictures.evaluateAll((all) => all.map((svg) => svg.innerHTML))));
	}
	expect(new Set(icons).size).toBe(names.length - 1);
	for (const name of names) await take(page, name);
	await expect(page.locator('[data-box]')).toHaveCount(names.length + 4);
	const places = await page
		.locator('[data-box]')
		.evaluateAll((all) => all.map((element) => element.getBoundingClientRect().toJSON()));
	for (const [i, a] of places.entries()) {
		for (const b of places.slice(i + 1)) {
			const apart =
				a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
			expect(apart).toBe(true);
		}
	}
});

test('the menu of boxes: groups, sockets, Escape and a drag to a place', async ({ page }) => {
	const group = page.getByRole('navigation').getByRole('button', { name: 'Lydkilder' });
	const kick = page.getByRole('navigation').getByRole('button', { name: 'Stortromme' });
	const button = page.getByRole('button', { name: 'Ny maskine' });
	await expect(group).toBeHidden();
	await button.click();
	// The same button, in the same place, closes the menu.
	await page.getByRole('navigation').getByRole('button', { name: 'Luk' }).click();
	await expect(group).toBeHidden();
	await button.click();
	await group.press('Enter');
	await expect(group).toHaveAttribute('aria-expanded', 'true');
	await expect(kick).toHaveAttribute('title', 'data ind, lyd ud');
	await kick.focus();
	await page.keyboard.press('Escape');
	await expect(kick).toBeHidden();
	await expect(group).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(group).toBeHidden();
	await expect(button).toBeFocused();

	await button.click();
	await group.click();
	const from = (await kick.boundingBox())!;
	await page.mouse.move(from.x + 30, from.y + 20);
	await page.mouse.down();
	await page.mouse.move(900, 200, { steps: 5 });
	await page.mouse.move(900, 90, { steps: 5 });
	await page.mouse.up();
	await expect(group).toBeHidden();
	const placed = (await box(page, 'Stortromme').boundingBox())!;
	expect(Math.abs(placed.x - 900)).toBeLessThan(50);
	expect(Math.abs(placed.y - 90)).toBeLessThan(50);
	await page.getByRole('button', { name: 'Fortryd' }).click();
	await expect(box(page, 'Stortromme')).toHaveCount(0);
});
