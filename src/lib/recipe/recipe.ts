/**
 * Reads the recipe of a box from top to bottom.
 *
 * - A line that makes something adds it to what is above.
 * - A line that changes something takes all of that kind from above, and replaces it.
 * - If a line needs something that no line above gives, the box gets a socket for it.
 */
import type { Box, Line } from '../patch/patch.ts';
import { parseLine, type Instruction } from './line.ts';
import { isSample, sampleOf } from './samples.ts';
import { findWord, type Flow } from './words.ts';

export type Hint =
	| { kind: 'unknown-word'; word: string }
	| { kind: 'unknown-sample'; word: string }
	| { kind: 'extra-word'; word: string }
	/** No line below uses the notes of this line. */
	| { kind: 'unused-notes' }
	/** This line stops all notes. */
	| { kind: 'silent' }
	/** This line changes a sound, but the sound is below it. */
	| { kind: 'early' }
	/** This line only changes the number, and the word below gives a new one. */
	| { kind: 'replaced'; word: string }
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
		const { word: name, numbers, extra, sample } = parseLine(line.text);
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
		// The line keeps its place, and is silent until its name is right.
		if (sample !== undefined && !isSample(sample)) {
			hints.set(line.id, { kind: 'unknown-sample', word: sample });
			continue;
		}

		lines.push({
			id: line.id,
			instruction: {
				word: name,
				numbers,
				settings: { ...line.settings },
				...(known.sample && { sample: sampleOf(sample) })
			}
		});
		if (word.takes) for (const source of above[word.takes]) links.push([source, line.id]);
		if (word.takes === word.gives) above[word.gives] = [line.id];
		else above[word.gives].push(line.id);
		if (word.category === 'make-sound' && ++sounds > 1 && !hints.has(line.id)) {
			hints.set(line.id, { kind: 'second-sound' });
		}
	}

	const socket = inputOf(box.id, 'sound');
	for (const { id, instruction } of lines) {
		if (hints.has(id)) continue;
		if (stopsAll(instruction)) hints.set(id, { kind: 'silent' });
		else if (sounds && links.some(([from, to]) => from === socket && to === id)) {
			hints.set(id, { kind: 'early' });
		}
	}

	const gives = present.sound ? 'sound' : present.notes ? 'notes' : null;
	if (gives) for (const source of above[gives]) links.push([source, outputOf(box.id)]);
	if (gives === 'sound') {
		for (const id of unusedNotes(lines, links)) hints.set(id, { kind: 'unused-notes' });
	}
	for (const [id, word] of replacedNumbers(lines, links)) {
		if (!hints.has(id)) hints.set(id, { kind: 'replaced', word });
	}
	return { takes: takes.sort(), gives, lines, links, hints };
}

/** Does no note get through this line? */
function stopsAll({ word, numbers }: Instruction): boolean {
	if (word === 'chance') return numbers[0] === 0;
	if (word !== 'steps' && word !== 'beat' && word !== 'chord') return false;
	return numbers.every((number) => number === null);
}

function unusedNotes(lines: Recipe['lines'], links: Recipe['links']): Line['id'][] {
	const used = new Set(links.map(([from]) => from));
	return lines
		.filter(({ id, instruction }) => findWord(instruction.word)?.gives === 'notes' && !used.has(id))
		.map(({ id }) => id);
}

/** The lines that change only a number that nothing uses, with the word that replaces the number. */
function replacedNumbers(lines: Recipe['lines'], links: Recipe['links']): [Line['id'], string][] {
	const instructions = new Map(lines.map(({ id, instruction }) => [id, instruction]));
	/** The first word that replaces the number of this node. It is null if something uses the number. */
	const replacer = (node: string): string | null => {
		const words = links
			.filter(([from]) => from === node)
			.map(([, to]) => {
				const instruction = instructions.get(to);
				const word = instruction && findWord(instruction.word);
				if (!word || word.gives === 'sound') return null;
				return word.number === 'new' ? instruction.word : replacer(to);
			});
		return words.includes(null) ? null : (words[0] ?? null);
	};
	return lines.flatMap(({ id, instruction }) => {
		// A rest stops a note, so a row with a rest does more than change the number.
		// A row without steps stops all notes.
		const { word: name, numbers } = instruction;
		const stops = name === 'steps' && (numbers.length === 0 || numbers.includes(null));
		if (!findWord(name)!.number || stops) return [];
		const word = replacer(id);
		return word ? [[id, word]] : [];
	});
}
