/**
 * What children do that the interface does not expect, and what must happen then. The steps come
 * first, and the last function checks the result.
 */
import { expect as wait, test, type Page } from '@playwright/test';
import { box, drag, isLoud, isSilent, level, middle, open, patch, take } from './helpers.ts';

/** Short, because a child does not wait. */
const expect = wait.configure({ timeout: 1500 });

type Result = () => Promise<void>;
/** Does the steps, and gives the check of the result. */
type Steps = (page: Page) => Promise<Result>;

const must = (title: string, steps: Steps) =>
	test(title, async ({ page }) => await (await steps(page))());

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const socket = (page: Page, name: string, side: 'in' | 'out') =>
	box(page, name).locator(`[data-port^=${side}]`).first();
const line = (page: Page, number: number) => page.getByRole('textbox', { name: `Linje ${number}` });
const texts = async (page: Page, index = 1): Promise<string[]> =>
	(await patch(page)).boxes[index].lines.map(({ text }: { text: string }) => text);
const card = (page: Page, word: string) =>
	page.getByRole('tabpanel').getByRole('button', { name: word });
const audible = (page: Page, timeout = 1500) =>
	page
		.waitForFunction(() => document.querySelector('meter')!.value > 0.02, null, { timeout })
		.then(() => {});

/** Starts the sound engine with one note, so that a later silence has a different cause. */
async function ready(page: Page) {
	await open(page);
	await page.keyboard.down('a');
	await isLoud(page);
	await page.keyboard.up('a');
	await isSilent(page);
}

type Row = string | [text: string, settings: Record<string, number>];
const machine = (id: string, rows: Row[], volume = 5) => ({
	id,
	name: id,
	volume,
	x: 40,
	y: 40,
	lines: rows.map((row, i) => {
		const [text, settings] = typeof row === 'string' ? [row, {}] : row;
		return { id: `${id}${i}`, text, settings };
	})
});
/** Opens a patch that is in the browser before the page starts. A cable is "from>to". */
async function openWith(page: Page, boxes: object[], cables: string[]) {
	const document = {
		format: 2,
		id: 'test',
		name: 'Test',
		volume: 4,
		boxes,
		cables: cables.map((cable) => {
			const [from, to] = cable.split('>');
			return { from, to };
		})
	};
	await page.addInitScript((json) => {
		if (localStorage.getItem('bongo:open')) return;
		localStorage.setItem('bongo:patch:test', json);
		localStorage.setItem('bongo:open', 'test');
	}, JSON.stringify(document));
	await page.goto('./');
}

test.use({ viewport: { width: 1366, height: 768 } });

test.describe('there is sound, or the reason for the silence is visible', () => {
	must('a new drum makes a sound when you hit it', async (page) => {
		await ready(page);
		await take(page, 'Kick');
		await isSilent(page);
		await button(page, 'Slå på Stortromme').click();
		return () => audible(page);
	});

	must('Start plays something in the first patch', async (page) => {
		await ready(page);
		await button(page, 'Start').click();
		return () => audible(page, 3000);
	});

	must('a sequencer with a cable plays after Start', async (page) => {
		await ready(page);
		await take(page, 'Steps');
		await socket(page, 'Sequencer', 'out').click();
		await socket(page, 'Lydkilde', 'in').click();
		await wait.poll(async () => (await patch(page)).cables.length).toBe(4);
		await button(page, 'Start').click();
		return () => audible(page, 3000);
	});

	must('a sound word in the keyboard machine gives sound', async (page) => {
		await ready(page);
		await button(page, 'Åbn Keyboard').click();
		await button(page, 'Ny linje').click();
		await page.getByRole('tab', { name: 'Lydkilder' }).click();
		await card(page, 'square').click();
		await wait.poll(() => texts(page, 0)).toEqual(['keys 4', 'square 5']);
		await page.keyboard.down('a');
		return () => audible(page);
	});

	must('a closed machine shows the line that it cannot read', async (page) => {
		await open(page);
		await button(page, 'Åbn Lydkilde').click();
		await line(page, 1).fill('sav 3');
		await button(page, 'Luk').click();
		return () => expect(box(page, 'Lydkilde')).toContainText('sav');
	});

	must('the page tells that the sound is on its way', async (page) => {
		await page.route('**/*.wasm', () => {});
		await open(page);
		await page.keyboard.press('a');
		return () => expect(page.getByRole('status')).not.toBeEmpty();
	});

	must('after a network error, the next key tries again', async (page) => {
		await page.route('**/flux-engine/**', (route) => route.abort());
		await open(page);
		await page.keyboard.press('a');
		await wait(page.getByRole('alert')).toBeVisible();
		await page.unroute('**/flux-engine/**');
		await page.keyboard.down('a');
		return () => audible(page, 8000);
	});
});

test.describe('a person can always play', () => {
	const others: Record<string, (page: Page) => Promise<void>> = {
		Start: (page) => button(page, 'Start').click(),
		'an empty part of the canvas': (page) => page.mouse.click(820, 200),
		'a slider': (page) => page.getByRole('slider', { name: 'lowpass' }).click()
	};
	for (const [name, press] of Object.entries(others)) {
		must(`the letters play after a click on ${name}`, async (page) => {
			await ready(page);
			await press(page);
			await page.keyboard.down('a');
			return () => audible(page);
		});
	}

	must('a held note continues while the mouse moves a slider', async (page) => {
		await ready(page);
		await page.keyboard.down('a');
		await isLoud(page);
		const { x, y } = await middle(page.getByRole('slider', { name: 'saw' }));
		await page.mouse.move(x, y);
		await page.mouse.down();
		await page.mouse.move(x + 10, y, { steps: 3 });
		await page.waitForTimeout(700);
		return async () => wait(await level(page)).toBeGreaterThan(0.02);
	});

	must('the letters do not go into a recipe that just opened', async (page) => {
		await ready(page);
		await button(page, 'Åbn Lydkilde').click();
		await wait(line(page, 1)).toBeVisible();
		await page.keyboard.type('asdf');
		await page.waitForTimeout(400);
		return async () => wait(await texts(page)).toEqual(['saw 3', 'lowpass 4']);
	});

	must('a note ends when its key goes up on a different piano key', async (page) => {
		await ready(page);
		await page.keyboard.down('Space');
		await isLoud(page);
		await page.keyboard.press('ArrowRight');
		await page.keyboard.up('Space');
		await page.waitForTimeout(1200);
		return async () => wait(await level(page)).toBeLessThan(0.001);
	});

	must('two keyboards are two instruments', async (page) => {
		await openWith(
			page,
			[machine('K', ['keys 4']), { ...machine('L', ['keys 4', 'saw 3']), y: 400 }],
			['L>speaker']
		);
		const keys = (name: string) => box(page, name).locator('.keys button').first();
		await keys('L').click({ delay: 300 });
		await isLoud(page);
		await isSilent(page);
		await keys('K').focus();
		await page.keyboard.down('a');
		await page.waitForTimeout(500);
		return async () => wait(await level(page)).toBeLessThan(0.001);
	});
});

test.describe('the canvas does what the hand means', () => {
	for (const [width, height] of [
		[1280, 620],
		[1366, 625],
		[1366, 657]
	]) {
		must(`nothing covers a socket in a window of ${width} by ${height}`, async (page) => {
			await page.setViewportSize({ width, height });
			await open(page);
			const port = socket(page, 'Lydkilde', 'out');
			await wait(port).toBeVisible();
			return async () => {
				const covered = await port.evaluate((element) => {
					const { x, y, width, height } = element.getBoundingClientRect();
					const top = document.elementFromPoint(x + width / 2, y + height / 2);
					return !element.contains(top);
				});
				wait(covered).toBe(false);
			};
		});
	}

	must('the button that removes a short cable does not cover the sockets', async (page) => {
		await open(page);
		const port = socket(page, 'Keyboard', 'out');
		const from = await middle(port);
		const to = await middle(socket(page, 'Lydkilde', 'in'));
		await page.mouse.move(from.x, (from.y + to.y) / 2);
		await page.waitForTimeout(200);
		return async () => {
			// The square that a person sees is 22 px high.
			const mine = await port.evaluate(
				(element, [x, y]) => element.contains(document.elementFromPoint(x, y)),
				[from.x, from.y + 9]
			);
			wait(mine).toBe(true);
		};
	});

	must('a drag makes a cable, also when a cable end waits', async (page) => {
		await open(page);
		await take(page, 'Metronome');
		const port = socket(page, 'Metronom', 'out');
		await port.click();
		await drag(page, port, await middle(box(page, 'Lydkilde').getByText('lowpass')));
		return () => expect.poll(async () => (await patch(page)).cables.length).toBe(4);
	});

	must('a cable end that waits accepts a click anywhere on a machine', async (page) => {
		await open(page);
		await take(page, 'Metronome');
		await socket(page, 'Metronom', 'out').click();
		await box(page, 'Lydkilde').getByText('lowpass').click();
		return () => expect.poll(async () => (await patch(page)).cables.length).toBe(4);
	});

	must('a click on a socket with an unsteady hand is a click', async (page) => {
		await open(page);
		const port = socket(page, 'Lydkilde', 'out');
		const { x, y } = await middle(port);
		await page.mouse.move(x, y);
		await page.mouse.down();
		await page.mouse.move(x + 5, y + 5, { steps: 3 });
		await page.mouse.up();
		return () => expect(port).toHaveAttribute('aria-pressed', 'true');
	});

	must('a machine that falls on another machine stays in view', async (page) => {
		await page.setViewportSize({ width: 1366, height: 680 });
		await open(page);
		await take(page, 'Kick');
		await drag(page, button(page, 'Flyt Stortromme'), await middle(page.getByRole('meter')));
		await page.waitForTimeout(600);
		return () => expect(box(page, 'Stortromme')).toBeInViewport({ ratio: 0.5 });
	});

	must('a machine that waits for its new place stays when you do something else', async (page) => {
		await open(page);
		const place = async () => {
			const { x, y } = (await patch(page)).boxes[1];
			return [x, y];
		};
		const before = await place();
		await button(page, 'Flyt Lydkilde').click();
		await button(page, 'Start').click();
		await page.mouse.click(820, 200);
		await page.waitForTimeout(400);
		return async () => wait(await place()).toEqual(before);
	});
});

test.describe('the recipe helps', () => {
	const openRecipe = async (page: Page) => {
		await open(page);
		await button(page, 'Åbn Lydkilde').click();
		await wait(line(page, 1)).toBeVisible();
	};

	must('a new sound goes above the effects', async (page) => {
		await openRecipe(page);
		await page.getByRole('button', { name: 'Fjern linje 1' }).click();
		await button(page, 'Ny linje').click();
		await page.getByRole('tab', { name: 'Lydkilder' }).click();
		await card(page, 'square').click();
		await wait.poll(async () => (await texts(page)).length).toBe(2);
		return async () => wait(await texts(page)).toEqual(['square 5', 'lowpass 4']);
	});

	must('a new pattern goes above the sound that uses it', async (page) => {
		await openRecipe(page);
		await button(page, 'Ny linje').click();
		await page.getByRole('tab', { name: 'Mønstre' }).click();
		await card(page, 'chord').click();
		await wait.poll(async () => (await texts(page)).length).toBe(3);
		return async () => wait(await texts(page)).toEqual(['chord 0 4 7', 'saw 3', 'lowpass 4']);
	});

	must('a melody comes back after a person tries a different word', async (page) => {
		await openRecipe(page);
		await line(page, 1).fill('steps 48 60 55 62');
		for (const word of ['chord', 'steps']) {
			await page.getByRole('button', { name: 'Vælg et andet ord på linje 1' }).click();
			await card(page, word).click();
			await wait.poll(async () => (await texts(page))[0]).toContain(word);
		}
		return async () => wait((await texts(page))[0]).toBe('steps 48 60 55 62');
	});

	must('no message about a loose cable after the cable fits again', async (page) => {
		await openRecipe(page);
		await page.getByRole('button', { name: 'Fjern linje 1' }).click();
		await button(page, 'Ny linje').click();
		await page.getByRole('tab', { name: 'Lydkilder' }).click();
		await card(page, 'square').click();
		await page.waitForTimeout(300);
		return async () => wait(await page.getByRole('status').innerText()).not.toContain('løs');
	});

	must('a double click on "Ny linje" does not choose a word', async (page) => {
		// In this window, the words come up under the pointer.
		await page.setViewportSize({ width: 1366, height: 625 });
		await openRecipe(page);
		const { x, y } = await middle(button(page, 'Ny linje'));
		await page.mouse.dblclick(x, y, { delay: 60 });
		await page.waitForTimeout(400);
		return async () => {
			wait(await texts(page)).toEqual(['saw 3', 'lowpass 4']);
			await expect(page.getByRole('tabpanel')).toBeVisible();
		};
	});

	must('a double click on the X of a line removes one line', async (page) => {
		await openRecipe(page);
		const { x, y } = await middle(page.getByRole('button', { name: 'Fjern linje 1' }));
		await page.mouse.dblclick(x, y, { delay: 60 });
		await page.waitForTimeout(400);
		return async () => wait(await texts(page)).toEqual(['lowpass 4']);
	});

	must('all words fit in a small window', async (page) => {
		await page.setViewportSize({ width: 1024, height: 600 });
		await openRecipe(page);
		await button(page, 'Ny linje').click();
		await wait(page.getByRole('tabpanel')).toBeVisible();
		return async () => {
			const { x, width } = (await button(page, 'Skjul ordene').boundingBox())!;
			wait(x + width).toBeLessThanOrEqual(1024);
		};
	});

	must('the back button closes the recipe, not Bongo', async (page) => {
		await page.goto('about:blank');
		await openRecipe(page);
		await page.goBack();
		return async () => {
			await expect(page.getByRole('meter')).toBeVisible();
			await expect(line(page, 1)).toHaveCount(0);
		};
	});
});

test.describe('work does not go away', () => {
	const menu = (page: Page) => page.getByRole('dialog', { name: 'Mine lyde' });
	const showMenu = async (page: Page) => {
		await page
			.getByRole('banner')
			.getByRole('button', { name: /^(Bongo|Test)/ })
			.click();
		await wait(menu(page)).toBeVisible();
	};
	const saved = (page: Page) =>
		page.evaluate(() => Object.keys(localStorage).filter((key) => key.includes(':patch:')).length);
	const tempo = async (page: Page) => (await patch(page)).tempo;

	must('a double click on the trash deletes one patch', async (page) => {
		await open(page);
		for (let i = 0; i < 2; i++) {
			await showMenu(page);
			await button(page, 'Ny').click();
			await wait(menu(page)).toBeHidden();
		}
		await wait.poll(() => saved(page)).toBe(3);
		await showMenu(page);
		const { x, y } = await middle(button(page, 'Slet Bongo 1'));
		await page.mouse.dblclick(x, y, { delay: 60 });
		await page.waitForTimeout(400);
		return async () => wait(await saved(page)).toBe(2);
	});

	must('a deleted patch can come back after the menu was closed', async (page) => {
		await open(page);
		await showMenu(page);
		await button(page, 'Ny').click();
		await wait.poll(() => saved(page)).toBe(2);
		await showMenu(page);
		await button(page, 'Slet Bongo 1').click();
		await page.keyboard.press('Escape');
		await showMenu(page);
		return () => expect(button(page, 'Hent Bongo 1 tilbage')).toBeVisible();
	});

	must('undo works after a reload', async (page) => {
		await open(page);
		await button(page, 'Smid Lydkilde ud').click();
		await wait.poll(async () => (await patch(page)).boxes.length).toBe(2);
		await page.reload();
		await wait(box(page, 'Keyboard')).toBeVisible();
		return () => expect(button(page, 'Fortryd')).toBeEnabled();
	});

	must('an old tab does not write over newer work', async (page) => {
		await open(page);
		const other = await page.context().newPage();
		await open(other);
		await other.getByRole('slider', { name: 'Tempo' }).focus();
		await other.keyboard.press('End');
		await wait.poll(() => tempo(other)).toBeGreaterThan(110);
		const newest = await tempo(other);
		await other.close();
		await page.reload();
		await wait(box(page, 'Keyboard')).toBeVisible();
		return async () => wait(await tempo(page)).toBe(newest);
	});

	must('a change to another patch keeps the work when the browser is full', async (page) => {
		await open(page);
		await page.evaluate(() => {
			for (let size = 1_000_000; size > 0; size = Math.floor(size / 2)) {
				try {
					for (let i = 0; ; i++) localStorage.setItem(`full:${size}:${i}`, 'x'.repeat(size));
				} catch {
					// Now try a smaller part.
				}
			}
		});
		await take(page, 'Kick');
		await wait(page.getByRole('alert')).toBeVisible();
		await showMenu(page);
		await button(page, 'Ny').click();
		await page.waitForTimeout(300);
		if (!(await menu(page).isVisible())) await showMenu(page);
		return async () => {
			await menu(page).getByRole('button', { name: 'Åbn Bongo 1' }).click({ timeout: 1500 });
			await expect(box(page, 'Stortromme')).toBeVisible();
		};
	});

	must('a patch that cannot open is still in the menu', async (page) => {
		await page.addInitScript(() => {
			if (localStorage.getItem('bongo:open')) return;
			localStorage.setItem('bongo:patch:cut', '{"format":2,"id":"cut","name":"Rummonster","bo');
			localStorage.setItem('bongo:open', 'cut');
		});
		await page.goto('./');
		await wait(box(page, 'Keyboard')).toBeVisible();
		await showMenu(page);
		return () => expect(menu(page).getByRole('listitem')).toHaveCount(2);
	});

	must('a patch with the same cable twice opens', async (page) => {
		await openWith(page, [machine('S', ['saw 3'])], ['S>speaker', 'S>speaker']);
		return () => expect(box(page, 'S')).toBeVisible();
	});
});

test.describe('one machine cannot make the others silent', () => {
	const start = async (page: Page) => {
		await wait(page.getByRole('meter')).toBeVisible();
		await button(page, 'Start').click();
	};
	/** The loudest moment of a later second, when the engine runs and the first beats are over. */
	const later = async (page: Page, after: number) => {
		await page.waitForTimeout(after);
		return page.evaluate(
			() =>
				new Promise<number>((resolve) => {
					const meter = document.querySelector('meter')!;
					const end = performance.now() + 2500;
					let most = 0;
					const look = () => {
						most = Math.max(most, meter.value);
						if (performance.now() < end) requestAnimationFrame(look);
						else resolve(most);
					};
					look();
				})
		);
	};
	const drum = machine('Drum', ['metro 4', 'kick 5']);

	must('a drum alone is loud in these tests', async (page) => {
		await openWith(page, [drum], ['Drum>speaker']);
		await start(page);
		const loudest = await later(page, 2000);
		return async () => wait(loudest).toBeGreaterThan(0.05);
	});

	must('a circle of data cables', async (page) => {
		await openWith(
			page,
			[
				machine('M', ['metro 4']),
				machine('A', ['up 2']),
				machine('Z', ['up 2']),
				machine('S', ['saw 3'], 0),
				drum
			],
			['M>A', 'A>Z', 'Z>A', 'Z>S', 'S>speaker', 'Drum>speaker']
		);
		await start(page);
		const loudest = await later(page, 2000);
		return async () => wait(loudest).toBeGreaterThan(0.05);
	});

	must('a circle of sound cables', async (page) => {
		await openWith(
			page,
			[machine('S', ['metro 4', 'saw 3']), machine('Z', ['room 5'], 7), drum],
			['S>Z', 'Z>Z', 'Z>speaker', 'Drum>speaker']
		);
		await start(page);
		const loudest = await later(page, 6000);
		return async () => wait(loudest).toBeGreaterThan(0.05);
	});
});

test.describe('the message about a machine that is deleted', () => {
	const back = (page: Page) =>
		page.locator('.messages').getByRole('button', { name: 'Fortryd', exact: true });

	must('has a button that brings the machine back', async (page) => {
		await open(page);
		const before = await patch(page);
		await button(page, 'Smid Rytme ud').click();
		await expect(page.getByRole('status')).toHaveText('Rytme er slettet.');
		await expect(box(page, 'Rytme')).toHaveCount(0);
		await back(page).click();
		return async () => {
			await expect(box(page, 'Rytme')).toHaveCount(1);
			await expect(page.getByRole('status')).toBeEmpty();
			await expect(button(page, 'Åbn Rytme')).toBeFocused();
			await wait.poll(async () => (await patch(page)).cables).toEqual(before.cables);
		};
	});

	must('goes away after a different change, so that it does not undo that one', async (page) => {
		await open(page);
		await button(page, 'Smid Rytme ud').click();
		await expect(back(page)).toBeVisible();
		const name = box(page, 'Keyboard').locator('.name');
		const { x, y } = await middle(name);
		await drag(page, name, { x: x + 60, y });
		return async () => {
			await expect(back(page)).toHaveCount(0);
			await expect(page.getByRole('status')).toBeEmpty();
		};
	});
});
