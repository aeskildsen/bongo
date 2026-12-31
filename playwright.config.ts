import { defineConfig, devices } from '@playwright/test';

// The tests use the built site, on the same path as on GitHub Pages. They make no sound in the room.
const url = 'http://127.0.0.1:4173/bongo/';

const PHONE = 'phone.spec.ts';
/** These tests are about the interface, not about the browser, so one browser is sufficient. */
const MISUSE = 'misuse.spec.ts';

/** No sound in the room, and a microphone that is not real: it gives short beeps. */
const CHROMIUM = [
	'--mute-audio',
	'--use-fake-device-for-media-stream',
	'--use-fake-ui-for-media-stream'
];
const FIREFOX = {
	'media.volume_scale': '0.0',
	'media.navigator.streams.fake': true,
	'media.navigator.permission.disabled': true
};

export default defineConfig({
	testDir: 'tests',
	timeout: 20_000,
	fullyParallel: true,
	forbidOnly: Boolean(process.env.CI),
	use: { baseURL: url },
	webServer: {
		command: 'node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4173 --strictPort',
		url,
		env: { BASE_PATH: '/bongo' },
		reuseExistingServer: !process.env.CI
	},
	projects: [
		{
			name: 'chromium',
			testIgnore: PHONE,
			use: { ...devices['Desktop Chrome'], launchOptions: { args: CHROMIUM } }
		},
		{
			name: 'firefox',
			testIgnore: [PHONE, MISUSE],
			use: {
				...devices['Desktop Firefox'],
				launchOptions: { firefoxUserPrefs: FIREFOX }
			}
		},
		{
			name: 'android',
			testMatch: PHONE,
			use: { ...devices['Pixel 7'], launchOptions: { args: CHROMIUM } }
		},
		{ name: 'iphone', testMatch: PHONE, use: { ...devices['iPhone 14'] } }
	]
});
