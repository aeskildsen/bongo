import { RuleTester } from 'eslint';
import svelte from 'eslint-plugin-svelte';
import { describe, it } from 'vitest';
import rule from './no-raw-text.js';

RuleTester.describe = describe;
RuleTester.it = it;

new RuleTester(svelteLanguage()).run('no-raw-text', rule, {
	valid: [
		{ filename: 'a.svelte', code: '<p>{m.hello()}</p>' },
		{ filename: 'a.svelte', code: '<kbd>A</kbd>' },
		{ filename: 'a.svelte', code: '<b class="big" title={m.hello()}>+</b>' },
		{ filename: 'a.svelte', code: '<style>p { color: red; }</style>' }
	],
	invalid: [
		{ filename: 'a.svelte', code: '<p>Hello</p>', errors: [{ messageId: 'raw' }] },
		{
			filename: 'a.svelte',
			code: '<button aria-label="Close">×</button>',
			errors: [{ messageId: 'raw' }]
		}
	]
});

function svelteLanguage() {
	const base = svelte.configs.base.find((config) => config.languageOptions?.parser);
	return { languageOptions: base!.languageOptions };
}
