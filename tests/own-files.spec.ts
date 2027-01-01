import { expect, test, type Page } from '@playwright/test';
import { toWav } from '../src/lib/sound/wav.ts';
import { box, isLoud, isLoudAfter, open, patch, PEAK, take } from './helpers.ts';

const RATE = 8000;
/** A tone, with silence before and after it. */
const tone = (seconds: number) =>
	Float32Array.from({ length: RATE * seconds }, (_, i) =>
		i < RATE / 4 || i > RATE * (seconds - 0.25) ? 0 : 0.5 * Math.sin(i / 3)
	);
const wav = (name: string, seconds: number) => ({
	name,
	mimeType: 'audio/wav',
	buffer: Buffer.from(toWav(tone(seconds), RATE))
});
const own = (page: Page) => page.getByRole('group', { name: 'egne lyde', exact: true });
const line = async (page: Page) => (await patch(page)).boxes[3].lines[0];

test.beforeEach(async ({ page }) => {
	await page.addInitScript(PEAK);
	await open(page);
	await take(page, 'Sample');
	await box(page, 'Sample').getByRole('button', { name: 'Åbn Sample' }).click();
	await page
		.getByRole('group', { name: 'Vælg en lyd' })
		.getByRole('button', { name: 'egne lyde' })
		.click();
});
async function give(page: Page, file: { name: string; mimeType: string; buffer: Buffer }) {
	const chooser = page.waitForEvent('filechooser');
	await own(page).getByRole('button', { name: 'Åbn en lydfil' }).click();
	await (await chooser).setFiles(file);
}

test('a file plays at once, and has its name in the line after a reload', async ({ page }) => {
	await give(page, wav('Min hund.wav', 2));
	await isLoud(page);
	await expect(
		own(page).getByRole('button', { name: 'own_min_hund', exact: true })
	).toHaveAttribute('aria-pressed', 'true');
	await expect.poll(async () => (await line(page)).text).toBe('sample own_min_hund');
	await page.reload();
	await expect(box(page, 'Sample').locator('[data-sample]')).toHaveText('own_min_hund');
	await box(page, 'Sample').getByRole('button', { name: 'Prik til Sample' }).click();
	await isLoud(page);
});

test('a long file becomes shorter, and a message says so', async ({ page }) => {
	await give(page, wav('lang.wav', 40));
	await expect(page.getByRole('status')).toContainText('de første 30 sekunder');
	await isLoud(page);
});

test('a file that is not a sound gives a message, and changes nothing', async ({ page }) => {
	await give(page, { name: 'lektier.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('nej') });
	await expect(page.getByRole('status')).toContainText('Bongo kan ikke læse filen');
	expect((await line(page)).text).toBe('sample elec_bell');
	await expect(own(page).getByRole('button', { name: 'Åbn en lydfil' })).toBeEnabled();
});

test('backwards, the start of a sound comes last', async ({ page }) => {
	// A loud start, and then a tone that the meter does not count. Bongo removes real silence.
	const early = Float32Array.from(
		{ length: RATE * 3 },
		(_, i) => (i < RATE * 0.3 ? 0.5 : 0.03) * Math.sin(i / 3)
	);
	const buffer = Buffer.from(toWav(early, RATE));
	await give(page, { name: 'pip.wav', mimeType: 'audio/wav', buffer });
	await isLoud(page);
	let pressed = 0;
	await isLoudAfter(page, async () => {
		pressed = Date.now();
		await page.getByRole('checkbox', { name: 'baglæns' }).click();
	});
	expect(Date.now() - pressed).toBeGreaterThan(2000);
});
