import { m } from '../paraglide/messages.js';
import type { Editor } from '../patch/editor.svelte.ts';
import { SPEAKER, type Line, type Patch } from '../patch/patch.ts';
import { parseLine, valuesOf, within, withNumber } from '../recipe/line.ts';
import { isOwn } from '../recipe/samples.ts';
import { WORDS, type Flow } from '../recipe/words.ts';
import type { Player } from '../sound/player.svelte.ts';
import {
	BOX_WIDTH,
	KEYS_WIDTH,
	TOUCH_KEYS_WIDTH,
	settle,
	type Point,
	type Rect
} from './geometry.ts';
import { tick } from 'svelte';
import { innerWidth } from 'svelte/reactivity/window';
import { colorValue } from './colors.ts';
import { hasKeys } from './faces.ts';
import { narrow, touch } from './screen.ts';

/** One end of a cable that waits for its other end. */
export interface LooseEnd {
	box: string;
	side: 'in' | 'out';
	flow: Flow;
	/** Where the pointer is, while a person drags the cable. */
	pointer: Point | null;
}

/** What happens on the screen now. It is not a part of the patch. */
export class Stage {
	/** The boxes measure themselves. The cables need the height. */
	heights: Record<string, number> = $state({});
	end: LooseEnd | null = $state(null);
	/** Where the pointer is while a loose end waits for a click. */
	pointer: Point | null = $state(null);
	/** The box that goes to the next place that the person clicks. */
	carried: string | null = $state(null);
	#opened: string | null = $state(null);
	#message = $state('');
	/** The steps of undo just after a box went away. A different change makes different steps. */
	#removed: { box: string; past: Patch[] } | null = $state.raw(null);
	/** The line of the keyboard that a person used last. */
	#played: string | null = $state(null);
	/** Is the text cursor in a field? Then the letters are text. */
	typing = $state(false);
	/** Did the person use a mouse or a finger last, and not a key? */
	byPointer = false;
	#timer: ReturnType<typeof setTimeout> | undefined;

	constructor(
		readonly editor: Editor,
		readonly player: Player
	) {
		player.onSampleLost = (name) => this.say(isOwn(name) ? m.recording_lost() : m.sound_offline());
	}

	/** The box with an open recipe. */
	get opened(): string | null {
		return this.#opened;
	}
	set opened(id: string | null) {
		if (this.#opened && this.#opened !== id) this.editor.tidy(this.#opened);
		this.#opened = id;
	}

	/** The line of the keyboard that the letters play. */
	get played(): string | null {
		const lines = this.editor.patch.boxes
			.flatMap((box) => box.lines)
			.filter(({ text }) => parseLine(text).word === 'keys')
			.map(({ id }) => id);
		return lines.find((id) => id === this.#played) ?? lines[0] ?? null;
	}
	set played(line: string) {
		this.#played = line;
	}

	/** Shows a short message, and a screen reader reads it. */
	say(message: string, time = 6000): void {
		this.#removed = null;
		this.#message = message;
		clearTimeout(this.#timer);
		this.#timer = setTimeout(() => (this.message = ''), time);
	}
	get message(): string {
		return this.#removed && !this.canPutBack ? '' : this.#message;
	}
	set message(message: string) {
		this.#removed = null;
		this.#message = message;
	}

	/** Removes a box. The message has a button that brings the box back. */
	remove(id: string): void {
		const name = this.editor.nameOf(id);
		if (this.opened === id) this.opened = null;
		this.editor.removeBox(id);
		this.say(m.box_removed({ name }), 10_000);
		this.#removed = { box: id, past: this.editor.steps.past };
	}
	/** Only the last change can go back. After a different change, the button must not undo that one. */
	get canPutBack(): boolean {
		return this.#removed !== null && this.#removed.past === this.editor.steps.past;
	}
	async putBack(): Promise<void> {
		if (!this.#removed || !this.canPutBack) return;
		const { box } = this.#removed;
		this.editor.undo();
		this.message = '';
		await tick();
		document.querySelector<HTMLElement>(`[data-open="${box}"]`)?.focus();
	}

	/** All keys of a keyboard must fit on a phone. */
	get keysWidth(): number {
		if (narrow.current) return Math.max(BOX_WIDTH - 4, (innerWidth.current ?? 0) - 24);
		return touch.current ? TOUCH_KEYS_WIDTH : KEYS_WIDTH;
	}

	octaveOf(line: Line): number {
		return Math.round(valuesOf({ ...parseLine(line.text), settings: {} }).octave);
	}

	/** Moves a keyboard to lower or higher notes. The limits are those of the word "keys". */
	shiftOctave(line: Line, step: number): void {
		const next = within(WORDS.keys.numbers[0], this.octaveOf(line) + step);
		if (next === this.octaveOf(line)) return;
		this.editor.change(`number:${line.id}:0`, () => (line.text = withNumber(line.text, 0, next)));
	}

	widthOf(id: string): number {
		const box = this.editor.box(id);
		return box && hasKeys(box) ? this.keysWidth : BOX_WIDTH;
	}

	/** The color of the header of a box: the one that a person chose, or else that of its flow. */
	colorOf(id: string): string {
		return colorValue(this.editor.box(id)?.color ?? '') ?? this.flowColorOf(id);
	}

	/** The color for data or for sound. It shows what the box gives. */
	flowColorOf(id: string): string {
		const flow = this.editor.gives(id);
		return flow ? `var(--${flow}-soft)` : 'var(--plain)';
	}

	rects(): Rect[] {
		const { boxes, speaker } = this.editor.patch;
		return [...boxes, { ...speaker, id: SPEAKER }].map(({ id, x, y }) => ({
			id,
			x,
			y,
			width: this.widthOf(id),
			height: this.heights[id] ?? 200
		}));
	}

	settle(): void {
		this.editor.makeRoom(settle(this.rects()));
	}

	/** Can the loose end go into this socket? */
	accepts(box: string, side: 'in' | 'out', flow: Flow): boolean {
		return this.end !== null && this.end.side !== side && this.end.flow === flow;
	}

	/** Puts the loose end into a socket. */
	plug(box: string): void {
		if (!this.end) return;
		if (this.end.side === 'out') this.editor.connect(this.end.box, box);
		else this.editor.connect(box, this.end.box);
		this.end = null;
	}

	/** The loose end falls on a box. It finds the correct socket. Gives false when it does not fit. */
	land(target: string): boolean {
		if (!this.end || target === this.end.box) return false;
		const { box, side, flow } = this.end;
		const [from, to] = side === 'out' ? [box, target] : [target, box];
		if (!this.editor.fits(from, to)) {
			const name = this.editor.nameOf(target);
			this.say(m.cable_wrong({ name, flow: flow === 'notes' ? m.notes() : m.sound() }));
			return false;
		}
		this.plug(target);
		this.say(m.cable_connected({ from: this.editor.nameOf(from), to: this.editor.nameOf(to) }));
		return true;
	}

	/** Closes the recipe, and gives the focus back to its box. */
	close(): void {
		if (!this.opened) return;
		document.querySelector<HTMLElement>(`[data-open="${this.opened}"]`)?.focus();
		this.opened = null;
	}

	cancel(): void {
		this.end = null;
		this.carried = null;
	}
}
