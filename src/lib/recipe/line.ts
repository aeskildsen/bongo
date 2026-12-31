import { findWord, type Param } from './words.ts';

/** A line that the sound layer can use. */
export interface Instruction {
	word: string;
	/** The numbers in the text. A null is a rest. In a row of x and -, each x is 1. */
	numbers: (number | null)[];
	settings: Record<string, number>;
}

export interface ParsedLine {
	word: string;
	numbers: (number | null)[];
	/** The first part that is not a number. It must go on a line of its own. */
	extra: string | null;
}

/** Reads "1/2", "0.5", "0,5" and "3". Gives null for all other text. */
export function readNumber(text: string): number | null {
	const fraction = /^(\d+)\/(\d+)$/.exec(text);
	if (fraction) return +fraction[2] ? +fraction[1] / +fraction[2] : null;
	return /^-?\d+([.,]\d+)?$/.test(text) ? +text.replace(',', '.') : null;
}

export function parseLine(text: string): ParsedLine {
	const [word, ...parts] = text.trim().toLowerCase().split(/\s+/);
	if (findWord(word)?.pattern) {
		const end = parts.findIndex((part) => !/^[x-]+$/.test(part));
		const own = end < 0 ? parts : parts.slice(0, end);
		const numbers = [...own.join('')].map((step) => (step === 'x' ? 1 : null));
		return { word, numbers, extra: end < 0 ? null : parts[end] };
	}
	const end = parts.findIndex((part) => part !== '-' && readNumber(part) === null);
	const own = end < 0 ? parts : parts.slice(0, end);
	return { word, numbers: own.map(readNumber), extra: end < 0 ? null : parts[end] };
}

/** A number inside the limits of its parameter. */
export function within(param: Param, value: number | null | undefined): number {
	return typeof value === 'number' && Number.isFinite(value)
		? Math.min(param.max, Math.max(param.min, value))
		: param.start;
}

/** All values of a line by name. A value that is not there gets its start value. */
export function valuesOf(line: Instruction): Record<string, number> {
	const word = findWord(line.word);
	if (!word) return {};
	return Object.fromEntries([
		...word.numbers.map((param, i) => [param.name, within(param, line.numbers[i])]),
		...word.settings.map((param) => [param.name, within(param, line.settings[param.name])])
	]);
}

/** Puts a new number into the text of a line, and keeps the rest as the person wrote it. */
export function withNumber(text: string, index: number, value: number | string): string {
	const parts = text.trim().split(/\s+/);
	const isNumber = parts[1 + index] !== undefined && readNumber(parts[1 + index]) !== null;
	parts.splice(1 + index, isNumber ? 1 : 0, String(value));
	return parts.join(' ');
}

/** Removes numbers from the text of a line, and puts new ones in their place. */
export function spliceNumbers(
	text: string,
	index: number,
	remove: number,
	...added: string[]
): string {
	const parts = text.trim().split(/\s+/);
	const present = Math.max(0, parseLine(text).numbers.length - index);
	parts.splice(1 + index, Math.min(remove, present), ...added);
	return parts.join(' ');
}

/**
 * Changes one step in a row of x and -. An empty text removes the step, and a step after the last
 * one makes the row longer. The spaces that a person puts between the steps stay.
 */
export function withStep(text: string, index: number, step: 'x' | '-' | ''): string {
	const [word, ...parts] = text.trim().split(/\s+/);
	const { numbers } = parseLine(text);
	let at = 0;
	let own = 0;
	while (own < parts.length && at + parts[own].length <= numbers.length) at += parts[own++].length;
	const rest = parts.splice(own);
	if (index >= numbers.length) parts.push((parts.pop() ?? '') + step);
	else {
		for (let i = 0, start = 0; i < parts.length; start += parts[i++].length) {
			const place = index - start;
			if (place < 0 || place >= parts[i].length) continue;
			const changed = parts[i].slice(0, place) + step + parts[i].slice(place + 1);
			parts[i] = changed;
			break;
		}
	}
	return [word, ...parts, ...rest].filter(Boolean).join(' ');
}

/** Where a number is in the text of a line, in characters. */
export function placeOfNumber(
	text: string,
	index: number
): { start: number; length: number } | null {
	const part = [...text.matchAll(/\S+/g)][index + 1];
	return part ? { start: part.index, length: part[0].length } : null;
}

/** Writes a number of beats as a person does: 1/2, 3/4, 2. */
export function writeBeats(value: number): string {
	for (const parts of [1, 2, 4, 8, 16]) {
		if (Number.isInteger(value * parts))
			return parts === 1 ? `${value}` : `${value * parts}/${parts}`;
	}
	return String(value);
}
