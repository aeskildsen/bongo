import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import { isLoud, isSilent, keyboard, open, PEAK, peak } from './helpers.ts';

test('one key gives one sound, and the sound ends with the key', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await open(page);
	await page.keyboard.down('a');
	await isLoud(page);
	await page.keyboard.up('a');
	await isSilent(page);
	expect(errors).toEqual([]);
});

test('a short click also gives a sound while the engine starts', async ({ page }) => {
	await open(page);
	await keyboard(page).getByRole('button').first().click();
	await isLoud(page);
	await isSilent(page);
});

test('the first note also ends when the sound device starts slowly', async ({ page }) => {
	// The clock of the engine stays at zero until the device takes its first sound.
	await page.route('**/dist/supersonic.js', (route) =>
		route.fulfill({
			contentType: 'text/javascript',
			body: `import { SuperSonic as Original } from './supersonic.js?original';
				export class SuperSonic extends Original {
					async init() {
						await super.init();
						const { clock } = this;
						const now = clock.now.bind(clock);
						const start = performance.now();
						clock.now = () => (performance.now() - start < 1500 ? 0 : now());
					}
				}`
		})
	);
	await page.addInitScript(PEAK);
	await open(page);
	await keyboard(page).getByRole('button').first().click();
	await expect.poll(() => peak(page), { timeout: 10_000 }).toBeGreaterThan(0.02);
	await isSilent(page);
});

test('a page that the browser kept, and shows again, still has sound', async ({ page }) => {
	await open(page);
	await page.keyboard.press('a');
	await isLoud(page);
	await isSilent(page);
	// The engine stops when the page goes away. The test browsers do not keep pages, so the events are made here.
	const loaded = page.waitForEvent('load', { timeout: 5000 }).catch(() => null);
	await page.evaluate(() => {
		for (const name of ['pagehide', 'pageshow'])
			dispatchEvent(new PageTransitionEvent(name, { persisted: true }));
	});
	await loaded;
	await expect(keyboard(page).getByRole('button').first()).toBeFocused();
	await page.keyboard.press('a');
	await isLoud(page);
});

test('a browser that cannot start the engine shows what to do', async ({ page }) => {
	await page.route('**/supersonic.js', (route) =>
		route.fulfill({ contentType: 'text/javascript', body: 'throw new Error("old browser")' })
	);
	await open(page);
	await page.keyboard.press('a');
	await expect(page.getByRole('alert')).toContainText('Prøv Firefox eller Chrome');
});

test('the page is in Danish, links to its source and passes axe', async ({ page }) => {
	await open(page);
	await expect(page.locator('html')).toHaveAttribute('lang', 'da');
	await expect(page.getByRole('link', { name: 'Kildekode' })).toHaveAttribute(
		'href',
		/^https:\/\/github\.com\/aeskildsen\/bongo/
	);
	// The licence asks for an offer that is easy to see. Nothing covers the link.
	await expect(page.getByRole('link', { name: 'Kildekode' })).toBeInViewport();
	await page.getByRole('link', { name: 'Kildekode' }).click({ trial: true });
	const { violations } = await new AxeBuilder({ page })
		.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
		.options({ rules: { 'target-size': { enabled: true } } })
		.analyze();
	expect(violations).toEqual([]);
});

test('the page sends nothing to other sites and sets no cookies', async ({ page, context }) => {
	const others: string[] = [];
	page.on('request', (request) => {
		const { protocol, hostname } = new URL(request.url());
		if (protocol.startsWith('http') && hostname !== '127.0.0.1') others.push(request.url());
	});
	await open(page);
	await page.keyboard.press('a');
	await isLoud(page);
	expect(others).toEqual([]);
	expect(await context.cookies()).toEqual([]);
});
