import { expect, type Locator, type Page } from '@playwright/test';
import { SHELF_GROUPS } from '../src/lib/patch/shelf.ts';

/** A short note must not end between two looks at the meter. */
export const SOON = { timeout: 10_000, intervals: [50] };

export const level = (page: Page) =>
	page.getByRole('meter').evaluate((meter: HTMLMeterElement) => meter.value);
/** Looks at the meter in each frame, because a short note is on it for only a moment. */
export const isLoud = (page: Page) =>
	page.waitForFunction(() => document.querySelector('meter')!.value > 0.02, null, SOON);
export const isSilent = (page: Page) => expect.poll(() => level(page), SOON).toBeLessThan(0.001);

export const keyboard = (page: Page) =>
	page.getByRole('group', { name: 'Klaviatur' }).locator('.keys');

/** The page is ready when the keyboard has the focus. */
export async function open(page: Page, address = './') {
	await page.goto(address);
	await expect(keyboard(page).getByRole('button').first()).toBeFocused();
	await expect.poll(() => patch(page)).not.toBeNull();
}

export const box = (page: Page, name: string) =>
	page.locator('[data-box]').filter({ has: page.getByRole('button', { name: `Flyt ${name}` }) });

export const patch = (page: Page) =>
	page.evaluate(() =>
		JSON.parse(localStorage.getItem(`bongo:patch:${localStorage.getItem('bongo:open')}`) ?? 'null')
	);

export const middle = async (locator: Locator) => {
	const { x, y, width, height } = (await locator.boundingBox())!;
	return { x: x + width / 2, y: y + height / 2 };
};
export async function drag(page: Page, from: Locator, to: { x: number; y: number }) {
	const start = await middle(from);
	await page.mouse.move(start.x, start.y);
	await page.mouse.down();
	await page.mouse.move((start.x + to.x) / 2, (start.y + to.y) / 2, { steps: 4 });
	await page.mouse.move(to.x, to.y, { steps: 4 });
	await page.mouse.up();
}

/** Opens the menu of boxes, if it is not open. */
export async function openMenu(page: Page, press: 'click' | 'tap' = 'click') {
	const menu = page.getByRole('navigation');
	if (!(await menu.locator('.drawer').isVisible())) {
		await menu.locator('[aria-controls=shelf]')[press]();
	}
	return menu;
}

/** Takes a box from the menu: first its group, then the box. */
export async function take(page: Page, name: string, press: 'click' | 'tap' = 'click') {
	const menu = await openMenu(page, press);
	const group = Object.entries(SHELF_GROUPS).find(([, boxes]) =>
		boxes.some((other) => other.name === name)
	);
	if (group) await menu.locator(`[data-group="${group[0]}"]`)[press]();
	await menu.locator(`[data-kind="${name}"]`)[press]();
}

/** The loudest sample that goes to the sound card, from the start of the page. */
export const PEAK = () => {
	const state = window as unknown as { peak: number };
	state.peak = 0;
	const connect = AudioNode.prototype.connect as (...args: unknown[]) => AudioNode;
	AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
		if (args[0] instanceof AudioDestinationNode) {
			const analyser = new AnalyserNode(this.context, { fftSize: 32768 });
			// Safari updates an analyser only when it leads to the speaker.
			const mute = new GainNode(this.context, { gain: 0 });
			connect.call(this, analyser);
			connect.call(connect.call(analyser, mute), args[0]);
			const wave = new Float32Array(analyser.fftSize);
			setInterval(() => {
				analyser.getFloatTimeDomainData(wave);
				for (const sample of wave) state.peak = Math.max(state.peak, Math.abs(sample));
			}, 100);
		}
		return connect.apply(this, args);
	} as typeof AudioNode.prototype.connect;
};

/** The loudest sample until now. It cannot miss a short note, also when the computer is busy. */
export const peak = (page: Page) =>
	page.evaluate(() => (window as unknown as { peak: number }).peak);

/** Makes a sound, and checks that it is loud. It needs PEAK. */
export async function isLoudAfter(page: Page, press: () => Promise<void>) {
	// The end of the sound before this one is still on its way.
	await expect(async () => {
		await page.evaluate(() => ((window as unknown as { peak: number }).peak = 0));
		await page.waitForTimeout(250);
		expect(await peak(page)).toBeLessThan(0.001);
	}).toPass({ intervals: [0] });
	await press();
	await expect.poll(() => peak(page), SOON).toBeGreaterThan(0.02);
}

/** Records how much the left and the right side of the sound differ, from the start of the page. */
export const SIDES = () => {
	const state = window as unknown as { apart: number };
	state.apart = 0;
	const connect = AudioNode.prototype.connect as (...args: unknown[]) => AudioNode;
	AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
		if (args[0] instanceof AudioDestinationNode) {
			const split = new ChannelSplitterNode(this.context, { numberOfOutputs: 2 });
			connect.call(this, split);
			// The sound engine subtracts the sides, so that both are from exactly the same time.
			const minus = new GainNode(this.context, { gain: -1 });
			const analyser = new AnalyserNode(this.context, { fftSize: 32768 });
			connect.call(split, analyser, 0);
			connect.call(split, minus, 1);
			connect.call(minus, analyser);
			const wave = new Float32Array(analyser.fftSize);
			setInterval(() => {
				analyser.getFloatTimeDomainData(wave);
				for (const sample of wave) state.apart = Math.max(state.apart, Math.abs(sample));
			}, 100);
		}
		return connect.apply(this, args);
	} as typeof AudioNode.prototype.connect;
};
export const apart = (page: Page) =>
	page.evaluate(() => (window as unknown as { apart: number }).apart);
