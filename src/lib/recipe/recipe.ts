/**
 * Reads the recipe of a box from top to bottom.
 *
 * - A line that makes something adds it to what is above.
 * - A line that changes something takes all of that kind from above, and replaces it.
 * - If a line needs something that no line above gives, the box gets a socket for it.
 */
import type { Box, Line } from '../patch/patch.ts';
import { parseLine, type Instruction } from './line.ts';
import { findWord, type Flow } from './words.ts';

export type Hint =
	| { kind: 'unknown-word'; word: string }
	| { kind: 'extra-word'; word: string }
	/** No line below uses the notes of this line. */
	| { kind: 'unused-notes' }
	/** Two sounds in one box have the same volume. */
	| { kind: 'second-sound' };

export interface Recipe {
	/** The sockets for what comes in. */
	takes: Flow[];
	/** The socket for what goes out. */
	gives: Flow | null;
	lines: { id: string; instruction: Instruction }[];
	/** Pairs of node names: lines, and the sockets of the box. */
	links: [string, string][];
	hints: Map<string, Hint>;
}

export const inputOf = (box: string, flow: Flow) => `${box}:in:${flow}`;
export const outputOf = (box: string) => `${box}:out`;

/**
 * The last correct word of each line. While a person types, a word is incomplete for a moment.
 * The line then keeps its place, so that sockets do not come and go.
 */
export type LastWords = Map<string, string>;

export function readRecipe(
	box: Pick<Box, 'id' | 'lines'>,
	lastWords: LastWords = new Map()
): Recipe {
	const takes: Flow[] = [];
	const hints: Recipe['hints'] = new Map();
	const lines: Recipe['lines'] = [];
	const links: Recipe['links'] = [];
	const above = { notes: [] as string[], sound: [] as string[] };
	const present = { notes: false, sound: false };
	let sounds = 0;

	for (const line of box.lines) {
		const { word: name, numbers, extra } = parseLine(line.text);
		const known = findWord(name);
		if (known) lastWords.set(line.id, name);
		else if (name) hints.set(line.id, { kind: 'unknown-word', word: name });
		else lastWords.delete(line.id);
		if (known && extra) hints.set(line.id, { kind: 'extra-word', word: extra });

		const word = known ?? findWord(lastWords.get(line.id) ?? '');
		if (!word) continue;
		if (word.takes && !present[word.takes]) {
			takes.push(word.takes);
			present[word.takes] = true;
			above[word.takes].push(inputOf(box.id, word.takes));
		}
		present[word.gives] = true;
		if (!known) continue;

		lines.push({
			id: line.id,
			instruction: { word: name, numbers, settings: { ...line.settings } }
		});
		if (word.takes) for (const source of above[word.takes]) links.push([source, line.id]);
		if (word.takes === word.gives) above[word.gives] = [line.id];
		else above[word.gives].push(line.id);
		if (word.category === 'make-sound' && ++sounds > 1 && !hints.has(line.id)) {
			hints.set(line.id, { kind: 'second-sound' });
		}
	}

	const gives = present.sound ? 'sound' : present.notes ? 'notes' : null;
	if (gives) for (const source of above[gives]) links.push([source, outputOf(box.id)]);
	if (gives === 'sound') {
		for (const id of unusedNotes(lines, links)) hints.set(id, { kind: 'unused-notes' });
	}
	return { takes: takes.sort(), gives, lines, links, hints };
}

function unusedNotes(lines: Recipe['lines'], links: Recipe['links']): Line['id'][] {
	const used = new Set(links.map(([from]) => from));
	return lines
		.filter(({ id, instruction }) => findWord(instruction.word)?.gives === 'notes' && !used.has(id))
		.map(({ id }) => id);
}
