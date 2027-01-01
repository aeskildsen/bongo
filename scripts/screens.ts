/**
 * Takes pictures of the states that a change in the interface can break, on a computer and on a
 * phone: "pnpm screens [folder]". Look at the pictures before and after a change. It makes no sound.
 *
 * It uses the browser of Playwright, or else a "chromium" on the PATH, as on NixOS.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium, devices, type Browser, type Page } from '@playwright/test';
import { createServer } from 'vite';
import { sharedPart, toHash } from '../src/lib/patch/share.ts';

const out = resolve(process.argv[2] ?? 'test-results/screens');
mkdirSync(out, { recursive: true });

const line = (id: string, text: string) => ({ id, text, settings: {} });
const box = (id: string, kind: string, x: number, y: number, lines: string[], color = '') => ({
	id,
	kind,
	name: '',
	color,
	icon: '',
	x,
	y,
	volume: 5,
	lines: lines.map((text, index) => line(`${id}${index}`, text))
});
/** Many machines, colors, a wrong word, and a cable that is loose. */
const BUSY = {
	format: 3,
	id: 'busy',
	name: 'Mange maskiner',
	tempo: 110,
	volume: 4,
	speaker: { x: 1010, y: 430 },
	boxes: [
		box('a', 'Keyboard', 16, 28, ['keys 4']),
		box('b', 'Sound maker', 16, 290, ['bell 5', 'dirt 3'], 'turquoise'),
		box('c', 'Metronome', 430, 28, ['metro 4']),
		box('d', 'Sequencer', 430, 270, ['steps 0 4 7 12'], 'yellow'),
		box('e', 'Beat', 760, 28, ['metro 16', 'beat x--xx-x-', 'kick 5'], 'pink'),
		box('f', 'Echo', 670, 400, ['echo 1/2']),
		box('g', 'Snare', 1090, 28, ['snare 5']),
		box('h', 'Sound maker', 340, 520, ['strngs 5', 'wobble 3'])
	],
	cables: [
		{ from: 'a', to: 'b' },
		{ from: 'c', to: 'd' },
		{ from: 'd', to: 'h' },
		{ from: 'b', to: 'f' },
		{ from: 'e', to: 'f' },
		{ from: 'f', to: 'speaker' },
		{ from: 'g', to: 'c' }
	]
};
/** Names and other text that a person wrote, and a sound of their own. */
const WRITTEN = {
	...BUSY,
	id: 'written',
	name: 'Det store monsterorkester i kælderen',
	boxes: [
		{ ...BUSY.boxes[0], name: 'Oskars bas' },
		...BUSY.boxes.slice(1),
		box('i', 'Sample', 16, 560, ['sample own_min_hund'])
	]
};

function openPatch(patch: { id: string }) {
	localStorage.setItem(`bongo:patch:${patch.id}`, JSON.stringify(patch));
	localStorage.setItem('bongo:open', patch.id);
}
const press = (page: Page, name: string) =>
	page.getByRole('button', { name, exact: true }).first().click();
/** On a phone, the button is in the menu of patches. */
async function openShare(page: Page) {
	const share = page.getByRole('button', { name: 'Del', exact: true });
	if (!(await share.isVisible())) await page.locator('[data-patches]').click();
	await share.click();
}
const STATES: Record<string, (page: Page) => Promise<void>> = {
	'1-start': async () => {},
	'2-many-playing': async (page) => {
		await press(page, 'Start');
		await page.waitForTimeout(900);
	},
	'3-recipe-words': async (page) => {
		await press(page, 'Åbn Lydkilde');
		await press(page, 'Ny linje');
	},
	'4-recipe-editors': async (page) => {
		await press(page, 'Åbn Rytme');
		await press(page, 'Indstillinger for kick');
	},
	'5-look': async (page) => {
		await press(page, 'Åbn Lydkilde');
		await press(page, 'Farve og ikon');
	},
	'6-shelf': async (page) => {
		await press(page, 'Ny maskine');
		await press(page, 'Lydkilder');
	},
	'7-patches': async (page) => press(page, 'Bongo 1'),
	'7b-share': async (page) => openShare(page),
	'7c-share-texts': async (page) => {
		await openShare(page);
		await page.locator('[data-texts]').waitFor();
		await page.getByRole('button', { name: 'Kopiér link' }).click();
	},
	'7d-shared': async (page) => {
		await page.goto(`${url}${await toHash(sharedPart(WRITTEN))}`);
		await page.getByRole('button', { name: 'Behold' }).waitFor();
	},
	'8-cable-message': async (page) => {
		await page.locator('[data-port="out:notes"]').first().click();
		await page.mouse.move(300, 300);
	},
	'9-sample': async (page) => {
		await press(page, 'Ny maskine');
		await press(page, 'Lydkilder');
		await page.locator('[data-kind=Sample]').click();
		await press(page, 'Åbn Sample');
		await press(page, 'sjove');
		await press(page, 'misc_crow');
	},
	'9b-waveform': async (page) => {
		await press(page, 'Ny maskine');
		await press(page, 'Lydkilder');
		await page.locator('[data-kind=Sample]').click();
		await press(page, 'Åbn Sample');
		await press(page, 'loops');
		await press(page, 'loop_amen');
		const start = page.locator('[data-waveform] [role=slider]');
		await start.first().press('PageUp');
		await start.first().press('PageUp');
		await start.last().press('PageDown');
		for (let i = 0; i < 7; i++) await page.getByRole('slider', { name: 'fade' }).press('ArrowLeft');
		await page.getByRole('checkbox', { name: 'baglæns' }).click();
		await page.getByRole('button', { name: 'Prik til Sample' }).last().click();
	},
	'10-recording': async (page) => {
		await page.goto(`${url}?recording=on`);
		await ready(page);
		await press(page, 'Ny maskine');
		await press(page, 'Lydkilder');
		await page.locator('[data-kind=Sample]').click();
		await press(page, 'Åbn Sample');
		await press(page, 'egne lyde');
		await press(page, 'Optag');
		await page.waitForTimeout(1500);
		await page.getByRole('button', { name: /^Stop \(/ }).click();
		await page.waitForTimeout(600);
		await press(page, 'Optag');
		await page.waitForTimeout(700);
	}
};
const SIZES = {
	computer: { viewport: { width: 1366, height: 768 } },
	phone: devices['Pixel 7']
};

async function ready(page: Page) {
	await page.locator('.keys button').first().waitFor();
	await page.evaluate(() => document.fonts.ready);
}
async function start(): Promise<Browser> {
	const args = [
		'--mute-audio',
		'--use-fake-device-for-media-stream',
		'--use-fake-ui-for-media-stream'
	];
	try {
		return await chromium.launch({ args });
	} catch {
		const executablePath = execFileSync('sh', ['-c', 'command -v chromium']).toString().trim();
		return chromium.launch({ args, executablePath });
	}
}

const server = await createServer({
	server: { host: '127.0.0.1', port: 0 },
	logLevel: 'error'
});
await server.listen();
const url = server.resolvedUrls!.local[0];
const browser = await start();
const problems: string[] = [];

async function take(size: keyof typeof SIZES, name: string) {
	const context = await browser.newContext({ ...SIZES[size], locale: 'da' });
	try {
		if (name === '2-many-playing') await context.addInitScript(openPatch, BUSY);
		if (name === '7c-share-texts') await context.addInitScript(openPatch, WRITTEN);
		const page = await context.newPage();
		await page.goto(url);
		await ready(page);
		await STATES[name](page);
		await page.waitForTimeout(500);
		await page.screenshot({ path: `${out}/${size}-${name}.png` });
	} catch (error) {
		problems.push(`${size} ${name}: ${String(error).split('\n')[0]}`);
	}
	await context.close();
}
/** All pictures of one size in one picture, which is quick to look at. */
async function sheet(size: keyof typeof SIZES) {
	const wide = size === 'computer' ? 1000 : 440;
	const page = await browser.newPage({
		viewport: { width: wide * (size === 'computer' ? 2 : 4), height: 800 }
	});
	const pictures = Object.keys(STATES)
		.map((name) => `${out}/${size}-${name}.png`)
		.filter(existsSync)
		.map((path) => `data:image/png;base64,${readFileSync(path).toString('base64')}`);
	await page.setContent(
		`<body style="margin:0;display:flex;flex-wrap:wrap;background:#777">${pictures
			.map((src) => `<img src="${src}" style="width:${wide - 12}px;margin:6px">`)
			.join('')}`
	);
	await page.waitForTimeout(300);
	await page.screenshot({ path: `${out}/sheet-${size}.png`, fullPage: true });
	await page.close();
}

// The first page makes the server read all files, and the others then start at once.
await take('computer', '1-start');
const names = Object.keys(STATES);
for (let i = 0; i < names.length; i += 4) {
	const some = names.slice(i, i + 4);
	await Promise.all(some.flatMap((name) => [take('computer', name), take('phone', name)]));
}
await Promise.all([sheet('computer'), sheet('phone')]);
await browser.close();
await server.close();
console.log(`The pictures are in ${out}`);
if (problems.length) {
	console.error(problems.join('\n'));
	process.exitCode = 1;
}
