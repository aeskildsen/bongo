import { parseLine, valuesOf } from '../recipe/line.ts';
import type { Flow } from '../recipe/words.ts';
import { mirrored, partOf } from '../sound/form.ts';
import { readPatchGraph } from './graph.ts';
import { MOST_PLACE, newLine, SPEAKER, type Box, type Line, type Patch } from './patch.ts';
import { boxName, kindName } from './names.ts';
import type { Steps } from './store.ts';

const MOST_STEPS = 200;
/** Changes of the same thing that follow each other in this time are one step of undo. */
const SAME_STEP = 1000;

/** The open patch, and everything that can change it. Each change can be undone. */
export class Editor {
	patch: Patch = $state()!;
	#lastWords = new Map<string, string>();
	#forgotten = $state(0);
	readonly graph = $derived.by(() => {
		void this.#forgotten;
		return readPatchGraph(this.patch, this.#lastWords);
	});
	#past: Patch[] = $state.raw([]);
	#future: Patch[] = $state.raw([]);
	#last = { what: '', time: 0 };

	/** The steps of undo of the patches that were open before. */
	readonly #others = new Map<string, Steps>();

	constructor(patch: Patch, steps?: Steps) {
		this.patch = patch;
		if (steps) this.steps = steps;
	}

	get steps(): Steps {
		return { past: this.#past, future: this.#future };
	}
	private set steps({ past, future }: Steps) {
		this.#past = past;
		this.#future = future;
	}

	readonly canUndo = $derived(this.#past.length > 0);
	readonly canRedo = $derived(this.#future.length > 0);

	/**
	 * Changes the patch. The parameter "what" names the thing that changes, such as "volume:box1".
	 * Many small changes of one thing, as when you move a slider, are one step of undo.
	 */
	change(what: string, edit: (patch: Patch) => void): void {
		const time = Date.now();
		if (what !== this.#last.what || time - this.#last.time > SAME_STEP) {
			this.#past = [...this.#past, $state.snapshot(this.patch)].slice(-MOST_STEPS);
		}
		this.#last = { what, time };
		this.#future = [];
		edit(this.patch);
	}

	/** Opens a different patch. Each patch has its own steps of undo. */
	open(patch: Patch): void {
		this.#others.set(this.patch.id, this.steps);
		this.steps = this.#others.get(patch.id) ?? { past: [], future: [] };
		this.#last = { what: '', time: 0 };
		this.#lastWords.clear();
		this.patch = patch;
	}

	/** Shows a newer version of the same patch, for example from another tab. */
	replace(newer: Patch): void {
		this.change('replace', () => (this.patch = newer));
	}

	undo(): void {
		if (!this.canUndo) return;
		this.#future = [...this.#future, $state.snapshot(this.patch)];
		this.patch = this.#past.at(-1)!;
		this.#past = this.#past.slice(0, -1);
		this.#last.what = '';
	}

	redo(): void {
		if (!this.canRedo) return;
		this.#past = [...this.#past, $state.snapshot(this.patch)];
		this.patch = this.#future.at(-1)!;
		this.#future = this.#future.slice(0, -1);
		this.#last.what = '';
	}

	box(id: string): Box | undefined {
		return this.patch.boxes.find((box) => box.id === id);
	}

	nameOf(id: string): string {
		if (id === SPEAKER) return kindName('Speaker');
		const box = this.box(id);
		return box ? boxName(box) : '';
	}

	takes(id: string): Flow[] {
		return id === SPEAKER ? ['sound'] : (this.graph.recipes.get(id)?.takes ?? []);
	}

	gives(id: string): Flow | null {
		return this.graph.recipes.get(id)?.gives ?? null;
	}

	/** A cable fits when the second box has a socket for what the first box gives. */
	fits(from: string, to: string): boolean {
		const flow = this.gives(from);
		return flow !== null && this.takes(to).includes(flow);
	}

	addBox(box: Box): void {
		this.#changeRecipe(`add:${box.id}`, box.id, () => this.patch.boxes.push(box));
	}

	removeBox(id: string): void {
		this.change(`remove:${id}`, (patch) => {
			patch.boxes = patch.boxes.filter((box) => box.id !== id);
			patch.cables = patch.cables.filter(({ from, to }) => from !== id && to !== id);
		});
	}

	moveBox(id: string, x: number, y: number): void {
		this.change(`move:${id}`, (patch) => {
			const box = id === SPEAKER ? patch.speaker : patch.boxes.find((box) => box.id === id);
			if (box)
				Object.assign(box, {
					x: Math.min(MOST_PLACE, Math.max(8, x)),
					y: Math.min(MOST_PLACE, Math.max(28, y))
				});
		});
	}

	/** Moves boxes to make room. This is not a step of undo, because no person asked for it. */
	makeRoom(moved: Map<string, number>): void {
		for (const box of this.patch.boxes) if (moved.has(box.id)) box.y = moved.get(box.id)!;
		if (moved.has(SPEAKER)) this.patch.speaker.y = moved.get(SPEAKER)!;
	}

	connect(from: string, to: string): void {
		if (this.patch.cables.some((cable) => cable.from === from && cable.to === to)) return;
		this.change(`connect:${from}:${to}`, (patch) => patch.cables.push({ from, to }));
	}

	disconnect(from: string, to: string): void {
		this.change(`disconnect:${from}:${to}`, (patch) => {
			patch.cables = patch.cables.filter((cable) => cable.from !== from || cable.to !== to);
		});
	}

	// ---- Recipes ----

	/** A box that starts to give sound gets a cable to the speaker, so that a person can hear it. */
	#changeRecipe(what: string, id: string, edit: () => void): void {
		const before = this.gives(id);
		this.change(what, (patch) => {
			edit();
			if (before === 'sound' || this.gives(id) !== 'sound') return;
			const heard = patch.cables.some(({ from, to }) => from === id && this.fits(from, to));
			if (!heard) patch.cables.push({ from: id, to: SPEAKER });
		});
	}
	#boxOf(line: Line): string {
		return this.patch.boxes.find(({ lines }) => lines.some(({ id }) => id === line.id))?.id ?? '';
	}

	setText(line: Line, text: string): void {
		this.#changeRecipe(`text:${line.id}`, this.#boxOf(line), () => {
			if (parseLine(text).sample !== parseLine(line.text).sample) this.#newSample(line);
			line.text = text;
			// The person writes a new row now, so it follows the new rule for small numbers.
			delete line.settings.exact;
		});
	}

	/** Gives a line a different word. The settings of the old word do not fit the new one. */
	setWord(line: Line, text: string, settings: Line['settings'] = {}): void {
		const { word } = parseLine(text);
		this.#changeRecipe(`word:${line.id}:${word}`, this.#boxOf(line), () => {
			line.text = text;
			line.settings = settings;
		});
	}

	setSetting(line: Line, name: string, value: number): void {
		this.change(`setting:${line.id}:${name}`, () => (line.settings[name] = value));
	}

	/** Plays a recorded sound backwards, or forwards again. The same part of it stays chosen. */
	setReverse(line: Line, reverse: boolean): void {
		const { place, end } = mirrored(
			partOf(valuesOf({ ...parseLine(line.text), settings: line.settings }))
		);
		this.change(`reverse:${line.id}`, () =>
			Object.assign(line.settings, { place, end, reverse: reverse ? 1 : 0 })
		);
	}

	/** Chooses the recorded sound of a line. */
	setSample(line: Line, name: string): void {
		this.#changeRecipe(`sample:${line.id}:${name}`, this.#boxOf(line), () => {
			line.text = `sample ${name}`;
			this.#newSample(line);
		});
	}
	/** The start and the end are places in the old sound. */
	#newSample(line: Line): void {
		delete line.settings.place;
		delete line.settings.end;
	}

	/** Puts lines into a box. If the line at that place is empty, they replace it. Gives the last one. */
	addLines(box: Box, at: number, texts: string[]): Line {
		const lines = texts.map((text) => newLine(text));
		this.#changeRecipe(`lines:${lines[0].id}`, box.id, () => {
			const empty = texts[0] !== '' && box.lines[at] && !box.lines[at].text.trim();
			box.lines.splice(at, empty ? 1 : 0, ...lines);
		});
		return lines.at(-1)!;
	}

	/** A box always has one line, so that there is a place to write. */
	removeLine(box: Box, line: Line): void {
		this.change(`remove-line:${line.id}`, () => {
			box.lines = box.lines.filter(({ id }) => id !== line.id);
			if (box.lines.length === 0) box.lines.push(newLine());
		});
	}

	moveLine(box: Box, line: Line, to: number): void {
		const from = box.lines.findIndex(({ id }) => id === line.id);
		if (from < 0 || to < 0 || to >= box.lines.length || from === to) return;
		this.change(`move-line:${line.id}`, () => {
			box.lines.splice(to, 0, ...box.lines.splice(from, 1));
		});
	}

	/** Removes the empty lines. This is not a step of undo, because nothing that plays changes. */
	tidy(id: string): void {
		const box = this.box(id);
		if (!box) return;
		const full = box.lines.filter(({ text }) => text.trim());
		if (full.length === box.lines.length) return;
		box.lines = full.length ? full : box.lines.slice(0, 1);
	}

	/** The person left the line. A word that is not correct now loses the sockets of the old word. */
	leaveLine(line: Line): void {
		if (this.graph.nodes.has(line.id) || !this.#lastWords.delete(line.id)) return;
		this.#forgotten++;
	}
}
