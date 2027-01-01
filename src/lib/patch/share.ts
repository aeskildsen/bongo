/**
 * Puts a complete patch into a link, and reads it again. The patch is after the "#", and a browser
 * does not send that part to a server. So no server sees a shared patch, and no server saves it.
 */
import { parseLine } from '../recipe/line.ts';
import { isOwn, isSample } from '../recipe/samples.ts';
import { findWord } from '../recipe/words.ts';
import { FIRST_NAME, newId, readPatch, SPEAKER, type Line, type Patch } from './patch.ts';
import { SHELF } from './shelf.ts';

/** A larger patch gets no link. A link with more data than this can be an attack. */
const MOST_BYTES = 200_000;
const LONGEST_PATCH_NAME = 40;
const LONGEST_BOX_NAME = 24;

/**
 * The line gets this name in place of the name of an own sound. The sound is not in the link, and
 * the same name can be a different sound in a different browser. A name that Bongo makes never has
 * a hyphen, so no sound can have this name.
 */
export const NOT_SHARED = 'own_not-shared';

/** A line without the name of an own sound, and with only the settings that its word has. */
function plainLine({ text, settings }: Line) {
	const { word, sample } = parseLine(text);
	const known = new Set(['exact', ...(findWord(word)?.settings ?? []).map(({ name }) => name)]);
	return {
		text: isOwn(sample) ? `${word} ${NOT_SHARED}` : text,
		settings: Object.fromEntries(Object.entries(settings).filter(([name]) => known.has(name)))
	};
}

/**
 * The part of a patch that goes into a link. It has only the fields that this version knows, so
 * that nothing goes along that the person cannot see.
 */
export function sharedPart(patch: Patch) {
	const places = new Map(patch.boxes.map(({ id }, index) => [id, String(index)]));
	return {
		format: patch.format,
		name: patch.name,
		tempo: patch.tempo,
		volume: patch.volume,
		speaker: { x: patch.speaker.x, y: patch.speaker.y },
		boxes: patch.boxes.map(({ id, kind, name, color, icon, x, y, volume, lines }) => {
			// In an old patch, the kind can be a name that a person wrote.
			const isKind = Object.hasOwn(SHELF, kind);
			return {
				id: places.get(id)!,
				kind: isKind ? kind : 'Empty',
				name: isKind ? name : name.trim() || kind,
				color,
				icon,
				x,
				y,
				volume,
				lines: lines.map(plainLine)
			};
		}),
		cables: patch.cables.map(({ from, to }) => ({
			from: places.get(from) ?? from,
			to: places.get(to) ?? to
		}))
	};
}
export type SharedPart = ReturnType<typeof sharedPart>;

/** Does the line have something that is not a word, a number or a sound of Bongo? */
function isFreeText(text: string): boolean {
	const { word, extra, sample } = parseLine(text);
	if (!word) return false;
	return !findWord(word) || extra !== null || (sample !== undefined && !isSample(sample));
}

/** The names and the other text that a person wrote, and that everyone with the link can read. */
export function writtenTexts({ name, boxes }: SharedPart): string[] {
	const isMade = new RegExp(`^(${FIRST_NAME} \\d+( \\(\\d+\\))?)?$`).test(name.trim());
	const texts = [
		...(isMade ? [] : [name]),
		...boxes.flatMap((box) => [
			box.name,
			...box.lines.map(({ text }) => text).filter((text) => isFreeText(text))
		])
	];
	return [...new Set(texts.map((text) => text.trim()).filter(Boolean))];
}

/** The own sounds that the patch uses, and that do not go into the link. */
export function ownSounds({ boxes }: Patch): string[] {
	const names = boxes.flatMap(({ lines }) => lines.map(({ text }) => parseLine(text).sample));
	return [...new Set(names.filter(isOwn))].filter((name) => name !== NOT_SHARED);
}

const START = '#p=';

/** Reads a stream to its end. It stops when there is too much data. */
async function readAll(stream: ReadableStream<Uint8Array>): Promise<Uint8Array<ArrayBuffer>> {
	const reader = stream.getReader();
	const parts: Uint8Array[] = [];
	let length = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		length += value.length;
		if (length > MOST_BYTES) {
			reader.cancel().catch(() => {});
			throw new Error('Too much data');
		}
		parts.push(value);
	}
	const all = new Uint8Array(length);
	let at = 0;
	for (const part of parts) {
		all.set(part, at);
		at += part.length;
	}
	return all;
}

/** Gives the part of the address after the page. Gives null when the patch is too large. */
export async function toHash(part: SharedPart): Promise<string | null> {
	const bytes = new TextEncoder().encode(JSON.stringify(part));
	if (bytes.length > MOST_BYTES) return null;
	const packed = await readAll(
		new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))
	);
	const text = Array.from(packed, (byte) => String.fromCharCode(byte)).join('');
	return START + btoa(text).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

export const hasPatch = (hash: string): boolean => hash.startsWith(START);

/**
 * Reads the patch in an address. The patch and its boxes get new names in the code, so that they
 * cannot replace a patch of this browser. Gives null when the link is damaged.
 */
export async function fromHash(hash: string): Promise<Patch | null> {
	// A message can put a full stop or a bracket after the link.
	const [, text = ''] = /^#p=([\w-]+)/.exec(hash) ?? [];
	if (!text || text.length > MOST_BYTES) return null;
	try {
		const packed = Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (letter) =>
			letter.charCodeAt(0)
		);
		const bytes = await readAll(
			new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
		);
		const patch = readPatch(JSON.parse(new TextDecoder().decode(bytes)));
		if (!patch) return null;
		const ids = new Map([
			[SPEAKER, SPEAKER],
			...patch.boxes.map(({ id }) => [id, newId()] as const)
		]);
		return {
			...patch,
			id: newId(),
			name: patch.name.slice(0, LONGEST_PATCH_NAME),
			boxes: patch.boxes.map((box) => ({
				...box,
				id: ids.get(box.id)!,
				name: box.name.slice(0, LONGEST_BOX_NAME)
			})),
			cables: patch.cables.map(({ from, to }) => ({ from: ids.get(from)!, to: ids.get(to)! }))
		};
	} catch {
		return null;
	}
}
