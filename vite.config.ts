import { paraglideVitePlugin } from '@inlang/paraglide-js';
import adapter from '@sveltejs/adapter-static';
import { sveltekit, type Config } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';
import { readBuildInfo } from './scripts/build-info.ts';

// eslint.config.js also uses this configuration.
export const svelteConfig: Config = {
	adapter: adapter(),
	// BASE_PATH is empty, or it starts with a slash: "/bongo" on GitHub Pages.
	paths: { base: (process.env.BASE_PATH ?? '') as '' | `/${string}` }
};

export default defineConfig({
	plugins: [
		sveltekit(svelteConfig),
		paraglideVitePlugin({
			project: './project.inlang',
			outdir: './src/lib/paraglide',
			emitTsDeclarations: true,
			strategy: ['localStorage', 'baseLocale']
		})
	],
	define: { __BONGO_BUILD__: JSON.stringify(readBuildInfo()) },
	test: { include: ['{src,scripts,lint}/**/*.test.ts'] }
});
