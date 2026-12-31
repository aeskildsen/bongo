/**
 * A patch is everything that a person builds: one JSON document. It has no functions and no
 * engine numbers, so it can go to a file or to a different version of Bongo.
 */

import { countsFromMiddle, parseLine, withNumber } from '../recipe/line.ts';
import { ROUND } from '../recipe/words.ts';

/** Add 1 when an older Bongo cannot read a new patch correctly. */
export const FORMAT = 3;
/** The speaker is not a box. Cables use this name for it. */
export const SPEAKER = 'speaker';

export interface Line {
	id: string;
	text: string;
	/** Settings that are not in the text, such as the envelope. */
	settings: Record<string, number>;
	/** The name of a recorded sound. It stays when the line gets a different word. */
	sample?: string;
}

export interface Box {
	id: string;
	/** What the box was on the shelf. It gives the name until a person writes a different one. */
	kind: string;
	/** Empty until a person writes a name. */
	name: string;
	/** The name of a color for the header. Empty until a person chooses one. */
	color: string;
	/** The name of an icon. Empty until a person chooses one. */
	icon: string;
	x: number;
	y: number;
	/** From 0 to 10. */
	volume: number;
	lines: Line[];
}

export interface Cable {
	from: string;
	to: string;
}

export interface Patch {
	format: number;
	id: string;
	name: string;
	/** Beats in a minute. */
	tempo: number;
	/** From 0 to 10. */
	volume: number;
	speaker: { x: number; y: number };
	boxes: Box[];
	cables: Cable[];
}

/** New patches get this name and a number. */
export const FIRST_NAME = 'Bongo';

export const newId = (): string => crypto.randomUUID().slice(0, 8);

export const newLine = (text = ''): Line => ({ id: newId(), text, settings: {} });

export const newBox = (kind: string, lines: string[], x: number, y: number): Box => ({
	id: newId(),
	kind,
	name: '',
	color: '',
	icon: '',
	x,
	y,
	volume: 5,
	lines: lines.map(newLine)
});

/** The first patch: one key makes one sound, and Start plays a rhythm. */
export function startPatch(name = `${FIRST_NAME} 1`, column = false): Patch {
	// In a column, all boxes are below each other, for a phone that stands up.
	const places = column
		? { keyboard: [12, 24], maker: [12, 330], speaker: [12, 580], rhythm: [12, 830] }
		: { keyboard: [60, 28], maker: [60, 287], speaker: [500, 376], rhythm: [500, 28] };
	const [x, y] = places.speaker;
	const keyboard = newBox('Keyboard', ['keys 4'], places.keyboard[0], places.keyboard[1]);
	const rhythm = newBox(
		'Beat',
		['metro 16', 'beat x--x--x-', 'kick 5'],
		places.rhythm[0],
		places.rhythm[1]
	);
	const maker = newBox('Sound maker', ['saw 3', 'lowpass 4'], places.maker[0], places.maker[1]);
	return {
		format: FORMAT,
		id: newId(),
		name,
		tempo: 110,
		volume: 4,
		speaker: { x, y },
		boxes: [keyboard, maker, rhythm],
		cables: [
			{ from: keyboard.id, to: maker.id },
			{ from: maker.id, to: SPEAKER },
			{ from: rhythm.id, to: SPEAKER }
		]
	};
}

/** Before format 2, the number of "metro" was the beats between two ticks. */
function newMetro(text: string): string {
	const { word, numbers } = parseLine(text);
	if (word !== 'metro' || typeof numbers[0] !== 'number') return text;
	const beats = Math.min(ROUND, Math.max(0.125, numbers[0]));
	return withNumber(text, 0, Math.round(ROUND / beats));
}

/** Before format 3, a comma in a row was the decimal sign. */
function newRow(text: string): string {
	if (!['steps', 'chord', 'random'].includes(parseLine(text).word)) return text;
	return text.replace(/(?<!\S)(-?\d+),(\d+)(?!\S)/g, '$1.$2');
}

/** Before format 3, a row with small numbers did not count from the key in the middle. */
function isExact(text: string): boolean {
	const { word, numbers } = parseLine(text);
	return word === 'steps' && countsFromMiddle(numbers);
}

type Data = Record<string, unknown>;
const isData = (value: unknown): value is Data =>
	typeof value === 'object' && value !== null && !Array.isArray(value);
const list = (value: unknown): Data[] => (Array.isArray(value) ? value.filter(isData) : []);
const text = (value: unknown, other = ''): string => (typeof value === 'string' ? value : other);
const number = (value: unknown, min: number, max: number, other: number): number =>
	typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : other;
/** A box cannot go farther away than this. */
export const MOST_PLACE = 10_000;
const place = (value: unknown) => number(value, 0, MOST_PLACE, 40);

/**
 * Reads a patch from any version of Bongo. It repairs or drops the parts that it cannot use, and
 * keeps the rest. Words that this version does not know stay in the text. Fields that it does not
 * know stay in the document, so that a newer version finds them again.
 * Gives null when the data is not a patch.
 */
export function readPatch(data: unknown): Patch | null {
	if (!isData(data) || !Array.isArray(data.boxes)) return null;
	const format = number(data.format, 1, Infinity, FORMAT);
	const ids = new Set<string>([SPEAKER]);
	const unique = (value: unknown) => {
		const id = text(value) && !ids.has(text(value)) ? text(value) : newId();
		ids.add(id);
		return id;
	};
	const boxes = list(data.boxes).map((box) => ({
		...box,
		id: unique(box.id),
		// Older patches have the kind in the name.
		kind: text(box.kind, text(box.name)),
		name: 'kind' in box ? text(box.name) : '',
		color: text(box.color),
		icon: text(box.icon),
		x: place(box.x),
		y: place(box.y),
		volume: number(box.volume, 0, 10, 5),
		lines: list(box.lines).map((line) => {
			let written = text(line.text);
			if (format < 2) written = newMetro(written);
			if (format < 3) written = newRow(written);
			const settings = Object.fromEntries(
				Object.entries(isData(line.settings) ? line.settings : {}).filter(
					(entry): entry is [string, number] => Number.isFinite(entry[1])
				)
			);
			if (format < 3 && isExact(written)) settings.exact = 1;
			// A name that this version does not know stays, so that a newer version finds it again.
			const { sample, ...rest } = line;
			return {
				...rest,
				...(typeof sample === 'string' && { sample }),
				id: unique(line.id),
				text: written,
				settings
			};
		})
	}));
	const starts = new Set(boxes.map((box) => box.id));
	const speaker = isData(data.speaker) ? data.speaker : {};
	return {
		...data,
		format: Math.max(FORMAT, format),
		id: text(data.id) || newId(),
		name: text(data.name),
		tempo: number(data.tempo, 40, 240, 110),
		volume: number(data.volume, 0, 10, 4),
		speaker: { x: place(speaker.x), y: place(speaker.y) },
		boxes,
		cables: list(data.cables)
			.map(({ from, to }) => ({ from: text(from), to: text(to) }))
			.filter(({ from, to }) => starts.has(from) && (starts.has(to) || to === SPEAKER))
			.filter(
				({ from, to }, i, all) =>
					all.findIndex((other) => other.from === from && other.to === to) === i
			)
	};
}
