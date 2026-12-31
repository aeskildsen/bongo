import { readFileSync } from 'node:fs';
import { RuleTester } from 'eslint';
import svelte from 'eslint-plugin-svelte';
import { describe, expect, it } from 'vitest';
import rule, { wrongValue } from './design-tokens.js';

RuleTester.describe = describe;
RuleTester.it = it;

const base = svelte.configs.base.find((config) => config.languageOptions?.parser);
const style = (css: string) => ({
	filename: 'a.svelte',
	code: `<p></p><style>p { ${css} }</style>`
});

new RuleTester({ languageOptions: base!.languageOptions }).run('design-tokens', rule, {
	valid: [
		'color: var(--ink); padding: 0 var(--space-3); border-radius: 50%',
		'--lane: 67px; margin-left: calc(var(--lane) - 2px)',
		'font: 700 var(--text-small) / 1.1 var(--font)',
		'border: var(--stroke) solid transparent; border: 0',
		'background: linear-gradient(90deg, var(--red-thing) 4px, transparent 0)',
		'width: 52px; top: -8px; stroke-width: 4',
		'border-radius: var(--round-press) var(--round-press) 0 0',
		'box-shadow: 0 0 0 7px var(--active)'
	].map(style),
	invalid: [
		'color: #fff',
		'background: rgb(0 0 0 / 0.5)',
		'border: var(--stroke) solid black',
		'padding: 0 12px',
		'margin-top: -6px',
		'gap: 0.5rem',
		'font-size: 15px',
		'font: 600 14px system-ui',
		'border-radius: 8px',
		'outline: 3px solid var(--ink)',
		'margin: calc(4px + 2px)'
	].map((css) => ({ ...style(css), errors: [{ messageId: 'token' }] }))
});

describe('app.css', () => {
	it('has no colors of its own', () => {
		const css = readFileSync('src/app.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
		// The edge of a machine is a mix of its own color with black.
		const own = [...css.matchAll(/^\t+([\w-]+): ([^;]+);/gm)].filter(
			([, property, value]) => wrongValue(property, value) === 'colors'
		);
		expect(own.map(([text]) => text.trim())).toEqual([]);
	});
});
