import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import svelte from 'eslint-plugin-svelte';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import ts from 'typescript-eslint';
import noRawText from './lint/no-raw-text.js';
import { svelteConfig } from './vite.config.ts';

export default defineConfig(
	{
		ignores: ['build/', '.svelte-kit/', 'static/', 'prototypes/', 'src/lib/paraglide/']
	},
	js.configs.recommended,
	...ts.configs.recommended,
	...svelte.configs.recommended,
	prettier,
	...svelte.configs.prettier,
	{
		languageOptions: { globals: { ...globals.browser, ...globals.node } },
		// TypeScript does this check.
		rules: { 'no-undef': 'off' }
	},
	{
		files: ['**/*.svelte', '**/*.svelte.ts'],
		plugins: { bongo: { rules: { 'no-raw-text': noRawText } } },
		rules: {
			'bongo/no-raw-text': 'error',
			// The accessibility warnings of the Svelte compiler are errors here.
			'svelte/valid-compile': 'error',
			'svelte/button-has-type': 'error',
			// Most maps here are not for the screen, and the rule cannot see the difference.
			'svelte/prefer-svelte-reactivity': 'off'
		},
		languageOptions: {
			parserOptions: {
				projectService: true,
				tsconfigRootDir: import.meta.dirname,
				extraFileExtensions: ['.svelte'],
				parser: ts.parser,
				svelteConfig
			}
		}
	}
);
