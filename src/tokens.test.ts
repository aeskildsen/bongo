import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/tokens.css', 'utf8');
const color = (name: string): string => {
	const value = css.match(new RegExp(`--${name}: (#[\\da-f]+);`))?.[1];
	if (!value) throw new Error(`--${name} is not a color`);
	return value.length === 4 ? value.replace(/[\da-f]/g, '$&$&') : value;
};
function light(hex: string): number {
	const [red, green, blue] = [1, 3, 5].map((at) => {
		const part = parseInt(hex.slice(at, at + 2), 16) / 255;
		return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}
function contrast(one: string, other: string): number {
	const [dark, bright] = [light(color(one)), light(color(other))].sort((a, b) => a - b);
	return (bright + 0.05) / (dark + 0.05);
}

describe('the colors have enough contrast (WCAG 2.2 AA)', () => {
	it.each([
		['ink', 'card'],
		['ink', 'paper'],
		['ink', 'bench'],
		['ink', 'active'],
		['ink', 'notes-soft'],
		['ink', 'sound-soft'],
		['ink', 'plain'],
		['quiet', 'card'],
		['quiet', 'well'],
		['quiet', 'button-off'],
		['on-strong', 'ink'],
		['on-strong', 'notes'],
		['on-strong', 'sound'],
		['on-strong', 'bad'],
		['sound', 'card'],
		['bad', 'card']
	])('text: %s on %s', (text, back) => expect(contrast(text, back)).toBeGreaterThanOrEqual(4.5));

	it.each([
		['notes', 'paper'],
		['sound', 'paper'],
		['notes', 'notes-soft'],
		['sound', 'sound-soft'],
		['quiet', 'paper'],
		['line', 'card'],
		['line', 'well'],
		['focus', 'card'],
		['active-edge', 'paper'],
		['active-edge', 'active'],
		['trace', 'screen']
	])('drawing: %s on %s', (mark, back) => expect(contrast(mark, back)).toBeGreaterThanOrEqual(3));
});
