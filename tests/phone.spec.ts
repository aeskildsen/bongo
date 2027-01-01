import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { box, isLoud, isSilent, open, openMenu, patch, PEAK, peak, take } from './helpers.ts';

/** A phone starts sound only while a finger goes up. The test browsers are less strict. */
const STRICT = () => {
	let permitted = false;
	for (const event of ['pointerup', 'touchend', 'click']) {
		addEventListener(
			event,
			() => {
				permitted = true;
				setTimeout(() => (permitted = false));
			},
			true
		);
	}
	const Original = window.AudioContext;
	window.AudioContext = class extends Original {
		constructor(options?: AudioContextOptions) {
			super(options);
			void super.suspend();
			(window as unknown as { audio: AudioContext }).audio = this;
		}
		override resume() {
			return permitted ? super.resume() : new Promise<void>(() => {});
		}
	};
};

const inside = async (page: Page, selector: string) => {
	const { width, height } = page.viewportSize()!;
	// The canvas cuts off what is outside it.
	const canvas = (await page.locator('main').boundingBox())!;
	const lowest = selector === '.key' ? canvas.y + canvas.height : height;
	const boxes = await page
		.locator(selector)
		.evaluateAll((all) => all.map((element) => element.getBoundingClientRect().toJSON()));
	expect(boxes.length).toBeGreaterThan(0);
	for (const { left, right, top, bottom } of boxes) {
		expect(left).toBeGreaterThanOrEqual(0);
		expect(top).toBeGreaterThanOrEqual(0);
		expect(right).toBeLessThanOrEqual(width + 0.5);
		expect(bottom).toBeLessThanOrEqual(lowest + 0.5);
	}
	return boxes;
};
const pageFits = (page: Page) =>
	page.evaluate(() => {
		const { scrollWidth, scrollHeight } = document.documentElement;
		return [scrollWidth - innerWidth, scrollHeight - innerHeight];
	});

test.beforeEach(({ page }) => page.addInitScript(STRICT));

test('the first tap gives sound, and the sound comes back after a call', async ({ page }) => {
	await page.addInitScript(PEAK);
	await open(page);
	const key = page.getByRole('button', { name: 'A 60' });
	await key.tap();
	await expect.poll(() => peak(page), { timeout: 10_000 }).toBeGreaterThan(0.02);
	await isSilent(page);
	// A call or a locked screen stops the sound.
	await page.evaluate(() => (window as unknown as { audio: AudioContext }).audio.suspend());
	await key.tap();
	// The next note is long, so that the meter cannot miss it.
	await page.keyboard.down('d');
	await isLoud(page);
	await page.keyboard.up('d');
});

test('the bars and all keys fit on the screen, standing up', async ({ page }) => {
	await open(page);
	await inside(page, '.bar button, .bar input');
	const keys = await inside(page, '.key');
	expect(keys).toHaveLength(13);
	expect(Math.min(...keys.map(({ width }) => width))).toBeGreaterThanOrEqual(26);
	expect(await pageFits(page)).toEqual([0, 0]);
	await expect(page.getByRole('link', { name: 'Kildekode' })).toBeInViewport();
	await page.getByRole('link', { name: 'Kildekode' }).tap({ trial: true });
	await page.getByRole('button', { name: 'Bongo 1' }).tap();
	await expect(page.getByRole('combobox', { name: 'Sprog' })).toBeInViewport();
});

test('the bars and all keys fit on the screen, lying down', async ({ page }) => {
	await page.setViewportSize({ width: 750, height: 342 });
	await open(page);
	await inside(page, '.bar button, .bar input');
	const keys = await inside(page, '.key');
	expect(Math.min(...keys.map(({ width }) => width))).toBeGreaterThanOrEqual(24);
	expect(await pageFits(page)).toEqual([0, 0]);
	await expect(page.getByRole('link', { name: 'Kildekode' })).toBeInViewport();
	await page.getByRole('link', { name: 'Kildekode' }).tap({ trial: true });
	await page.getByRole('button', { name: 'Bongo 1' }).tap();
	await expect(page.getByRole('combobox', { name: 'Sprog' })).toBeInViewport();
});

test('a recorded sound plays at a tap', async ({ page }) => {
	await page.addInitScript(PEAK);
	await open(page);
	await take(page, 'Sample', 'tap');
	await box(page, 'Sample').getByRole('button', { name: 'Åbn Sample' }).tap();
	await page.getByRole('button', { name: 'loops', exact: true }).tap();
	const sound = page.getByRole('button', { name: 'loop_amen', exact: true });
	await expect(sound).toBeInViewport({ ratio: 1 });
	await sound.tap();
	await expect.poll(() => peak(page), { timeout: 10_000 }).toBeGreaterThan(0.02);
});

test('build, connect, open a recipe and hear a change', async ({ page }) => {
	await page.addInitScript(PEAK);
	await open(page);
	await take(page, 'Kick', 'tap');
	const kick = box(page, 'Stortromme');
	await expect.poll(async () => (await patch(page)).cables.length).toBe(4);

	await kick.getByRole('button', { name: 'Åbn Stortromme' }).tap();
	await page.getByRole('button', { name: 'Ny linje' }).tap();
	await page.getByRole('tabpanel').getByRole('button', { name: 'echo' }).tap();
	await expect
		.poll(async () => (await patch(page)).boxes[3].lines.map(({ text }: { text: string }) => text))
		.toEqual(['kick 5', 'echo 1/2']);
	// No text field has the focus, so the keyboard of the phone stays away.
	expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe('INPUT');
	await inside(page, '[aria-label="Opskrift"] [data-line]');
	await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeInViewport();
	await page.getByRole('button', { name: 'Prik til Stortromme' }).tap();
	await expect.poll(() => peak(page), { timeout: 10_000 }).toBeGreaterThan(0.02);
	await page.getByRole('button', { name: 'Luk' }).tap();
	await expect(page.getByRole('button', { name: 'Ny maskine' })).toBeInViewport();
});

test('no lane goes over the words', async ({ page }) => {
	await open(page);
	await page.getByRole('button', { name: 'Åbn Keyboard' }).tap();
	await page.getByRole('button', { name: 'Ny linje' }).tap();
	const { x, width } = (await page.locator('.socket.out').boundingBox())!;
	const { y, height } = (await page.getByRole('tab', { name: 'Input' }).boundingBox())!;
	const onTop = await page.evaluate(
		([x, y]) => document.elementFromPoint(x, y)?.closest('.picker') !== null,
		[x + width / 2, y + height / 2]
	);
	expect(onTop).toBe(true);
});

test('a finger on a box moves the canvas, and not the box', async ({ page, browserName }) => {
	test.skip(browserName !== 'chromium', 'Only Chromium can make the movement of a finger.');
	await open(page);
	const before = await patch(page);
	const { x, y } = (await page.getByRole('meter').evaluate((meter) => {
		const place = document.querySelector('[data-box]')!.getBoundingClientRect();
		return meter && { x: place.left + place.width / 2, y: place.bottom - 14 };
	}))!;
	const finger = await page.context().newCDPSession(page);
	const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', by = 0) =>
		finger.send('Input.dispatchTouchEvent', {
			type,
			touchPoints: type === 'touchEnd' ? [] : [{ x, y: y - by }]
		});
	await send('touchStart');
	for (let by = 10; by <= 150; by += 10) await send('touchMove', by);
	await send('touchEnd');
	const canvas = page.getByRole('region', { name: 'Dine maskiner' });
	await expect.poll(() => canvas.evaluate((element) => element.scrollTop)).toBeGreaterThan(80);
	await page.waitForTimeout(300);
	expect(await patch(page)).toEqual(before);
});

test('axe finds no problems on a phone, with the boxes and with a recipe', async ({ page }) => {
	await open(page);
	const look = async () => {
		const { violations } = await new AxeBuilder({ page })
			.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
			.options({ rules: { 'target-size': { enabled: true } } })
			.analyze();
		expect(violations.map(({ id, nodes }) => [id, nodes.map((node) => node.html)])).toEqual([]);
	};
	await look();
	const menu = await openMenu(page, 'tap');
	await menu.getByRole('button', { name: 'Lydkilder' }).tap();
	await inside(page, '.drawer button');
	await look();
	await page.getByRole('button', { name: 'Stop', exact: true }).tap();
	await expect(menu.locator('.drawer')).toBeHidden();
	await page.getByRole('button', { name: 'Åbn Lydkilde' }).tap();
	await page.getByRole('button', { name: 'Indstillinger for saw' }).tap();
	await look();
});

test('the button to share is in the menu of patches', async ({ page }) => {
	await open(page);
	await page.getByRole('banner').getByRole('button', { name: 'Bongo 1' }).tap();
	await page.getByRole('button', { name: 'Del', exact: true }).tap();
	const share = page.getByRole('dialog', { name: 'Del Bongo 1' });
	await expect(share.getByRole('button', { name: 'Kopiér link' })).toBeInViewport();
	await share.getByRole('button', { name: 'Luk' }).tap();
	await expect(share).toBeHidden();
	await expect(page.getByRole('dialog', { name: 'Mine lyde' })).toBeVisible();
});
