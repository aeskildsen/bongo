import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { newBox, startPatch } from '../src/lib/patch/patch.ts';
import { sharedPart, toHash } from '../src/lib/patch/share.ts';
import { box, isLoud, open, patch } from './helpers.ts';

const banner = (page: Page) => page.getByRole('region', { name: 'Nogen har delt den her lyd.' });
const dialog = (page: Page) => page.getByRole('dialog', { name: /^Del / });
const saved = (page: Page) =>
	page.evaluate(() => Object.keys(localStorage).filter((key) => key.includes(':patch:')).length);
const hash = (page: Page) => page.evaluate(() => location.hash);

/** The link to a patch with one machine less than the first patch. */
async function link(name = 'Rummonster') {
	const shared = startPatch(name);
	shared.boxes.pop();
	return `./${await toHash(sharedPart(shared))}`;
}
/** Keeps what the page copies, because not all browsers let a test read the clipboard. */
const CLIPBOARD = () => {
	Object.defineProperty(navigator, 'clipboard', {
		value: {
			writeText: async (text: string) => {
				(window as unknown as { copied: string }).copied = text;
			}
		}
	});
};
const copied = (page: Page) =>
	page.evaluate(() => (window as unknown as { copied: string }).copied);

test('a copied link opens the same patch in a different browser', async ({ page, browser }) => {
	await page.addInitScript(CLIPBOARD);
	await open(page);
	await page.getByRole('button', { name: 'Slet Lydkilde' }).click();
	await page.getByRole('button', { name: 'Del', exact: true }).click();
	await expect(dialog(page)).toContainText('se det hele');
	await dialog(page).getByRole('button', { name: 'Kopiér link' }).click();
	await expect(dialog(page).getByRole('status')).toHaveText('Linket er kopieret.');
	const address = await copied(page);

	const other = await (await browser.newContext({ locale: 'da' })).newPage();
	await other.goto(address);
	await expect(banner(other)).toBeVisible();
	await expect(box(other, 'Keyboard')).toBeVisible();
	await expect(box(other, 'Lydkilde')).toHaveCount(0);
	await other.context().close();
});

test('the person sees what others can read, and which sounds stay', async ({ page }) => {
	const mine = startPatch('Emmas beat');
	mine.boxes[0].name = 'Oskars bas';
	mine.boxes.push(newBox('Sample', ['sample own_min_hund'], 40, 600));
	await page.addInitScript((mine) => {
		localStorage.setItem(`bongo:patch:${mine.id}`, JSON.stringify(mine));
		localStorage.setItem('bongo:open', mine.id);
	}, mine);
	await page.goto('./');
	await page.getByRole('button', { name: 'Del', exact: true }).click();
	await expect(dialog(page).locator('[data-texts] li')).toHaveText(['Emmas beat', 'Oskars bas']);
	await expect(dialog(page)).toContainText('Del ikke dit fulde navn');
	await expect(dialog(page).locator('[data-sounds] li')).toHaveText(['own_min_hund']);
	const { violations } = await new AxeBuilder({ page })
		.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
		.analyze();
	expect(violations.map(({ id }) => id)).toEqual([]);
	await page.keyboard.press('Escape');
	await expect(page.getByRole('button', { name: 'Del', exact: true })).toBeFocused();
});

test('without the clipboard, the person can copy the link by hand', async ({ page }) => {
	await page.addInitScript(() =>
		Object.defineProperty(navigator, 'clipboard', { value: undefined })
	);
	await open(page);
	await page.getByRole('button', { name: 'Del', exact: true }).click();
	await dialog(page).getByRole('button', { name: 'Kopiér link' }).click();
	await expect(dialog(page).getByRole('textbox', { name: 'Link' })).toHaveValue(/#p=[\w-]+$/);
});

test('a kept patch has the changes, and leaves the others and the address alone', async ({
	page
}) => {
	await open(page);
	const mine = await patch(page);
	await page.goto(await link('Bongo 1'));
	await expect(banner(page)).toBeVisible();
	// It is silent until the person plays it, and it is not saved.
	await expect(page.getByRole('button', { name: 'Start' })).toHaveAttribute(
		'aria-pressed',
		'false'
	);
	await box(page, 'Højttaler').getByRole('slider', { name: 'Lydstyrke' }).fill('7');
	await page.waitForTimeout(400);
	expect(await saved(page)).toBe(1);
	expect(await patch(page)).toEqual(mine);

	await banner(page).getByRole('button', { name: 'Behold' }).click();
	await expect(banner(page)).toHaveCount(0);
	await expect.poll(() => hash(page)).toBe('');
	expect(await patch(page)).toMatchObject({ name: 'Bongo 1 (2)', volume: 7 });
	expect(await saved(page)).toBe(2);
	await page.reload();
	await expect(banner(page)).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'Bongo 1 (2)' })).toBeVisible();
});

test('a shared patch plays before the person keeps it', async ({ page }) => {
	await page.goto(await link());
	await expect(banner(page)).toBeVisible();
	await page.keyboard.down('a');
	await isLoud(page);
	await page.keyboard.up('a');
});

test('a reload keeps the shared patch, also with an open recipe', async ({ page }) => {
	await page.goto(await link());
	await expect(banner(page)).toBeVisible();
	await box(page, 'Lydkilde').getByRole('button', { name: 'Åbn Lydkilde' }).click();
	await expect(page.getByRole('button', { name: 'Ny linje' }).first()).toBeVisible();
	await page.reload();
	await expect(banner(page)).toBeVisible();
});

test('the back button does not bring the shared patch again', async ({ page }) => {
	await page.goto(await link());
	await expect(banner(page)).toBeVisible();
	await box(page, 'Lydkilde').getByRole('button', { name: 'Åbn Lydkilde' }).click();
	await expect.poll(() => page.evaluate(() => history.length)).toBeGreaterThan(1);
	await banner(page).getByRole('button', { name: 'Behold' }).click();
	await expect.poll(() => hash(page)).toBe('');
	await page.goBack();
	await expect.poll(() => hash(page)).toBe('');
	await expect(banner(page)).toHaveCount(0);
	expect(await saved(page)).toBe(1);
});

test('"no thanks" and a different patch both leave nothing behind', async ({ page }) => {
	await open(page);
	await page.goto(await link());
	await banner(page).getByRole('button', { name: 'Nej tak' }).click();
	await expect(banner(page)).toHaveCount(0);
	await expect.poll(() => hash(page)).toBe('');
	await expect(page.getByRole('button', { name: 'Bongo 1' })).toBeFocused();

	// A link that comes while Bongo is open.
	const address = await link('Rumskib');
	await page.evaluate((next) => (location.hash = next), address.slice(2));
	await expect(banner(page)).toBeVisible();
	await page.getByRole('button', { name: 'Rumskib' }).click();
	await page.getByRole('button', { name: 'Åbn Bongo 1' }).click();
	await expect(banner(page)).toHaveCount(0);
	await expect.poll(() => hash(page)).toBe('');
	expect(await saved(page)).toBe(1);
});

test('"no thanks" can be undone, and the changes come back', async ({ page }) => {
	await open(page);
	await page.goto(await link());
	const volume = box(page, 'Højttaler').getByRole('slider', { name: 'Lydstyrke' });
	await expect(banner(page)).toBeVisible();
	const address = await hash(page);
	await volume.fill('7');
	await banner(page).getByRole('button', { name: 'Nej tak' }).click();
	await expect(volume).toHaveValue('4');
	await expect.poll(() => hash(page)).toBe('');
	await page.locator('.messages').getByRole('button', { name: 'Fortryd' }).click();
	await expect(banner(page)).toBeVisible();
	await expect(volume).toHaveValue('7');
	await expect.poll(() => hash(page)).toBe(address);
	// The steps of undo also come back, and nothing is saved before the person keeps it.
	await page.getByRole('banner').getByRole('button', { name: 'Fortryd' }).click();
	await expect(volume).toHaveValue('4');
	await page.waitForTimeout(400);
	expect(await saved(page)).toBe(1);
	await page.reload();
	await expect(banner(page)).toBeVisible();
});

test('a machine says that its sound did not come along', async ({ page }) => {
	const shared = startPatch('Hund');
	shared.boxes.push(newBox('Sample', ['sample own_min_hund'], 40, 600));
	await page.goto(`./${await toHash(sharedPart(shared))}`);
	await expect(box(page, 'Sample').locator('[data-sample]')).toHaveText(
		'Lyden kom ikke med. Vælg en anden.'
	);
});

test('a damaged link says so, and opens the patch of the person', async ({ page }) => {
	await page.goto('./#p=abcdef');
	await expect(page.getByRole('status')).toContainText('Linket virker ikke.');
	await expect(banner(page)).toHaveCount(0);
	await expect(box(page, 'Lydkilde')).toBeVisible();
	await expect.poll(() => hash(page)).toBe('');
});
