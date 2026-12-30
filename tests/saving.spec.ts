import { expect, test } from '@playwright/test';
import { box, isLoud, open, patch } from './helpers.ts';

test('a reload opens the same patch', async ({ page }) => {
	await open(page);
	const volume = box(page, 'Højttaler').getByRole('slider', { name: 'Lydstyrke' });
	await volume.fill('7');
	await expect.poll(async () => (await patch(page))?.volume).toBe(7);
	const before = await patch(page);
	await page.reload();
	await expect(volume).toHaveValue('7');
	expect(await patch(page)).toEqual(before);
});

test('a patch from a newer version still plays', async ({ page }) => {
	await page.addInitScript(() => {
		const line = (id: string, text: string) => ({ id, text, settings: {} });
		const patch = {
			format: 99,
			boxes: [
				{ id: 'k', name: 'K', lines: [line('a', 'keys 4')] },
				{ id: 's', name: 'S', lines: [line('b', 'saw 3'), line('c', 'cloud 5')] },
				{ id: 'x', shape: 'unknown' }
			],
			cables: [
				{ from: 'k', to: 's' },
				{ from: 's', to: 'speaker' }
			]
		};
		localStorage.setItem('bongo:patch:new', JSON.stringify(patch));
		localStorage.setItem('bongo:open', 'new');
	});
	await open(page);
	await page.keyboard.down('a');
	await isLoud(page);
	await page.keyboard.up('a');
});
