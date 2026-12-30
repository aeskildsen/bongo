import { expect, test } from '@playwright/test';
import { box, isLoud, open, patch, PEAK, take } from './helpers.ts';

test('no patch is louder than the limit (design rule 18)', async ({ page }) => {
	await page.addInitScript(PEAK);
	await page.addInitScript(() => {
		const line = (id: string, text: string, settings = {}) => ({ id, text, settings });
		const loud = Array.from({ length: 12 }, (_, i) => ({
			id: `s${i}`,
			name: `S${i}`,
			volume: 10,
			lines: [
				line(`a${i}`, ['saw 10', 'square 0', 'kick 10', 'noise 10'][i % 4], { stay: 10 }),
				line(`b${i}`, 'dirt 10'),
				line(`c${i}`, 'echo 1/8 1/4', { feedback: 10 })
			]
		}));
		const patch = {
			format: 1,
			volume: 10,
			boxes: [{ id: 'k', name: 'Keyboard', lines: [line('k1', 'keys 2')] }, ...loud],
			cables: loud.flatMap(({ id }) => [
				{ from: 'k', to: id },
				{ from: id, to: 'speaker' }
			])
		};
		localStorage.setItem('bongo:patch:loud', JSON.stringify(patch));
		localStorage.setItem('bongo:open', 'loud');
	});
	await open(page);
	for (const key of 'asdfgh') await page.keyboard.down(key);
	await isLoud(page);
	await page.waitForTimeout(2500);
	const peak = await page.evaluate(() => (window as unknown as { peak: number }).peak);
	expect(peak).toBeGreaterThan(0.2);
	expect(peak).toBeLessThanOrEqual(0.501);
});

test.describe('with touch', () => {
	test.use({ hasTouch: true, viewport: { width: 1180, height: 820 } });

	test('play, add, connect, move and remove', async ({ page, browserName }) => {
		await open(page);
		await page.getByRole('button', { name: 'A 60' }).tap();
		await isLoud(page);
		await take(page, 'Kick', 'tap');
		const kick = box(page, 'Stortromme');
		await kick.locator('[data-port="out:sound"]').tap();
		await box(page, 'Højttaler').locator('[data-port="in:sound"]').tap();
		await expect.poll(async () => (await patch(page)).cables.length).toBe(3);
		await kick.getByRole('button', { name: 'Slå på Stortromme' }).tap();
		await isLoud(page);

		// Only Chromium can make the movement of a finger in a test.
		if (browserName === 'chromium') {
			const before = (await kick.boundingBox())!;
			const name = (await kick.getByRole('button', { name: 'Flyt Stortromme' }).boundingBox())!;
			const finger = await page.context().newCDPSession(page);
			const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', by = 0) =>
				finger.send('Input.dispatchTouchEvent', {
					type,
					touchPoints: type === 'touchEnd' ? [] : [{ x: name.x + 20, y: name.y + 20 + by }]
				});
			await touch('touchStart');
			for (const by of [20, 60, 100, 140]) await touch('touchMove', by);
			await touch('touchEnd');
			await expect.poll(async () => (await kick.boundingBox())!.y - before.y).toBeCloseTo(140, -1);
			// Chromium makes no click from a tap that comes less than about 600 ms after such a drag.
			await page.waitForTimeout(1200);
		}
		await kick.getByRole('button', { name: 'Smid Stortromme ud' }).tap();
		await expect(kick).toHaveCount(0);
	});
});
