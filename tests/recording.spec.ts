import { expect, test, type Page } from '@playwright/test';
import { box, isLoud, isSilent, open, patch, take } from './helpers.ts';

const picker = (page: Page) => page.getByRole('group', { name: 'Vælg en lyd' });
const own = (page: Page) => page.getByRole('group', { name: 'egne lyde', exact: true });
const record = (page: Page) => own(page).getByRole('button', { name: 'Optag', exact: true });
const saved = (page: Page) =>
	page.evaluate(
		() =>
			new Promise<number>((done) => {
				const opening = indexedDB.open('bongo-recordings', 1);
				opening.onupgradeneeded = () => opening.result.createObjectStore('sounds');
				opening.onsuccess = () => {
					const count = opening.result.transaction('sounds').objectStore('sounds').count();
					count.onsuccess = () => {
						opening.result.close();
						done(count.result);
					};
				};
			})
	);
/** Counts the open microphones. */
const COUNT = () => {
	const state = window as unknown as { tracks: MediaStreamTrack[] };
	state.tracks = [];
	const devices = navigator.mediaDevices;
	const get = devices.getUserMedia.bind(devices);
	devices.getUserMedia = async (wanted) => {
		const stream = await get(wanted);
		state.tracks.push(...stream.getTracks());
		return stream;
	};
};
const microphones = (page: Page) =>
	page.evaluate(() => {
		const { tracks } = window as unknown as { tracks: MediaStreamTrack[] };
		return [tracks.length, tracks.filter(({ readyState }) => readyState === 'live').length];
	});

async function openPicker(page: Page) {
	await take(page, 'Sample');
	await box(page, 'Sample').getByRole('button', { name: 'Åbn Sample' }).click();
}
async function start(page: Page) {
	await page.addInitScript(COUNT);
	await open(page, './?recording=on');
	await openPicker(page);
	await picker(page).getByRole('button', { name: 'egne lyde' }).click();
}
async function recordOne(page: Page) {
	await record(page).click();
	const stop = own(page).getByRole('button', { name: /^Stop/ });
	await expect(stop).toBeVisible();
	await page.waitForTimeout(1500);
	await stop.click();
	// It cannot record again until the sound is saved.
	await expect(record(page)).toBeEnabled();
}

test('recording is off until the address switches it on', async ({ page }) => {
	await page.addInitScript(COUNT);
	const buttons = async (recording: number) => {
		await box(page, 'Sample').getByRole('button', { name: 'Åbn Sample' }).click();
		await picker(page).getByRole('button', { name: 'egne lyde' }).click();
		await expect(own(page).getByRole('button', { name: 'Åbn en lydfil' })).toBeVisible();
		await expect(record(page)).toHaveCount(recording);
	};
	await open(page);
	await take(page, 'Sample');
	await buttons(0);
	expect(await microphones(page)).toEqual([0, 0]);
	await open(page, './?recording=on');
	await buttons(1);
	// The browser does not remember it.
	await open(page);
	await buttons(0);
});

test('a recording plays, and it is there after a reload', async ({ page }) => {
	await start(page);
	expect(await microphones(page), 'the microphone waits for the button').toEqual([0, 0]);
	await recordOne(page);
	await isLoud(page);
	expect(await microphones(page), 'the microphone is closed').toEqual([1, 0]);
	const sound = own(page).getByRole('button', { name: 'own_1', exact: true });
	await expect(sound).toHaveAttribute('aria-pressed', 'true');
	await expect.poll(async () => (await patch(page)).boxes[3].lines[0].text).toBe('sample own_1');
	await page.reload();
	await box(page, 'Sample').getByRole('button', { name: 'Prik til Sample' }).click();
	await isLoud(page);
});

test('Bongo is silent while it records, and plays again after', async ({ page }) => {
	await start(page);
	await page.getByRole('button', { name: 'Start', exact: true }).click();
	await isLoud(page);
	await record(page).click();
	await expect(own(page).getByRole('button', { name: /^Stop/ })).toBeVisible();
	await isSilent(page);
	await own(page).getByRole('button', { name: /^Stop/ }).click();
	await isLoud(page);
});

test('a recording ends by itself after ten seconds', async ({ page }) => {
	test.setTimeout(40_000);
	await start(page);
	await record(page).click();
	await expect(own(page).getByRole('button', { name: /^Stop/ })).toBeVisible();
	await expect(record(page)).toBeEnabled({ timeout: 15_000 });
	expect(await microphones(page)).toEqual([1, 0]);
	expect(await saved(page)).toBe(1);
});

test('to close the recipe also closes the microphone, and saves nothing', async ({ page }) => {
	await start(page);
	await record(page).click();
	await expect(own(page).getByRole('button', { name: /^Stop/ })).toBeVisible();
	await page.getByRole('button', { name: 'Luk' }).click();
	await expect.poll(() => microphones(page)).toEqual([1, 0]);
	await page.waitForTimeout(500);
	expect(await saved(page)).toBe(0);
});

test('delete asks first, and then removes the sound for good', async ({ page }) => {
	await start(page);
	await recordOne(page);
	expect(await saved(page)).toBe(1);
	const trash = own(page).getByRole('button', { name: 'Slet own_1' });
	await trash.click();
	await own(page).getByRole('button', { name: 'Behold' }).click();
	expect(await saved(page)).toBe(1);
	await trash.click();
	await own(page).getByRole('button', { name: 'Slet', exact: true }).click();
	await expect(trash).toHaveCount(0);
	expect(await saved(page)).toBe(0);
	await box(page, 'Sample').getByRole('button', { name: 'Prik til Sample' }).click();
	await expect(page.getByRole('status')).toContainText('Lyden er ikke i denne browser');
});

test('without permission, a message says what to do', async ({ page }) => {
	await start(page);
	await page.evaluate(() => {
		navigator.mediaDevices.getUserMedia = () =>
			Promise.reject(new DOMException('no', 'NotAllowedError'));
	});
	await record(page).click();
	await expect(page.getByRole('status')).toContainText('Bongo må ikke bruge mikrofonen');
	await expect(record(page)).toBeEnabled();
	expect(await saved(page)).toBe(0);
});

test('a new recording does not get the number of a deleted one', async ({ page }) => {
	await start(page);
	await recordOne(page);
	await own(page).getByRole('button', { name: 'Slet own_1' }).click();
	await own(page).getByRole('button', { name: 'Slet', exact: true }).click();
	await recordOne(page);
	await expect(own(page).getByRole('button', { name: 'own_2', exact: true })).toBeVisible();
});
