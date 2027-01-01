import { findWord, type Param } from './words.ts';

/** A line that the sound layer can use. */
export interface Instruction {
	word: string;
	/** The numbers in the text. A null is a rest. In a row of x and -, each x is 1. */
	numbers: (number | null)[];
	settings: Record<string, number>;
	/** The recorded sound, for a word that plays one. */
	sample?: string;
}

export interface ParsedLine {
	word: string;
	numbers: (number | null)[];
	/** The first part that is not a number. It must go on a line of its own. */
	extra: string | null;
	/** The name after a word that plays a recorded sound. */
	sample?: string;
}

/** Reads "1/2", "0.5", "0,5" and "3". Gives null for all other text. */
export function readNumber(text: string): number | null {
	const fraction = /^(\d+)\/(\d+)$/.exec(text);
	if (fraction) return +fraction[2] ? +fraction[1] / +fraction[2] : null;
	return /^-?\d+([.,]\d+)?$/.test(text) ? +text.replace(',', '.') : null;
}

/**
 * Splits a line into its word and its parts, with their places in the text. A comma is the decimal
 * sign for a word that reads one number ("wait 0,5"). In a row, a comma goes between the numbers
 * ("steps 48,60"). A phone writes long dashes, which mean the same as a short one.
 */
function partsOf(text: string): { text: string; start: number }[] {
	const plain = text.replace(/[–—−]/g, '-');
	const first = /[^\s,]+/.exec(plain);
	if (!first) return [];
	const { index: start, 0: name } = first;
	const row = findWord(name.toLowerCase())?.numbers.length !== 1;
	const parts = plain
		.slice(start + name.length)
		.matchAll(row ? /[^\s,]+/g : /[^\s,]+(?:,[^\s,]+)*/g);
	return [
		{ text: name, start },
		...[...parts].map((part) => ({ text: part[0], start: start + name.length + part.index }))
	];
}
const textsOf = (text: string): string[] => partsOf(text).map((part) => part.text);

/** The number of parts after the word that the word can read. */
function ownParts(text: string): number {
	const [word = '', ...parts] = textsOf(text.toLowerCase());
	// In a rhythm, a person can also write 1 and 0 in place of x and -.
	const reads = findWord(word)?.pattern
		? (part: string) => /^[x10-]+$/.test(part)
		: (part: string) => part === '-' || readNumber(part) !== null;
	const end = parts.findIndex((part) => !reads(part));
	return end < 0 ? parts.length : end;
}

export function parseLine(text: string): ParsedLine {
	const [word = '', ...parts] = textsOf(text.toLowerCase());
	// The name of a sound can have spaces on its button, so "heavy kick" is one name.
	if (findWord(word)?.sample)
		return { word, numbers: [], extra: null, ...(parts.length && { sample: parts.join('_') }) };
	const count = ownParts(text);
	const own = parts.slice(0, count);
	const numbers = findWord(word)?.pattern
		? [...own.join('')].map((step) => (step === 'x' || step === '1' ? 1 : null))
		: own.map(readNumber);
	return { word, numbers, extra: parts[count] ?? null };
}

/** The key in the middle of a keyboard: C. */
export const MIDDLE_C = 60;
/** A person cannot hear the notes below this number well. */
const LOW = 24;

/**
 * A row with only small numbers counts from the key in the middle, as "chord" counts from its
 * note. So "steps 0 4 7" is a melody, and not a rumble that nobody hears.
 */
export function countsFromMiddle(numbers: (number | null)[]): boolean {
	const notes = numbers.filter((number) => number !== null);
	return notes.length > 0 && notes.every((note) => note < LOW);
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
	const parts = textsOf(text);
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
	const parts = textsOf(text);
	const present = Math.max(0, parseLine(text).numbers.length - index);
	parts.splice(1 + index, Math.min(remove, present), ...added);
	return parts.join(' ');
}

/**
 * Changes one step in a row of x and -. An empty text removes the step, and a step after the last
 * one makes the row longer. The spaces that a person puts between the steps stay.
 */
export function withStep(text: string, index: number, step: 'x' | '-' | ''): string {
	const [word = '', ...parts] = textsOf(text);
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

/** The text before the first part that is not a number, and the text from that part to the end. */
export function splitExtra(text: string): [string, string] {
	const extra = partsOf(text)[1 + ownParts(text)];
	if (!extra) return [text, ''];
	return [text.slice(0, extra.start).replace(/[\s,]+$/, ''), text.slice(extra.start)];
}

/** Where a number is in the text of a line, in characters. */
export function placeOfNumber(
	text: string,
	index: number
): { start: number; length: number } | null {
	const part = partsOf(text)[index + 1];
	return part ? { start: part.start, length: part.text.length } : null;
}

/** Writes a number of beats as a person does: 1/2, 3/4, 2. */
export function writeBeats(value: number): string {
	for (const parts of [1, 2, 4, 8, 16]) {
		if (Number.isInteger(value * parts))
			return parts === 1 ? `${value}` : `${value * parts}/${parts}`;
	}
	return String(value);
}
