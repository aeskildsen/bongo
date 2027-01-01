/**
 * Saves patches in the browser. Each patch has its own entry, so that a damaged patch does not
 * harm the others. When the browser cannot save, the work stays in memory until the page closes.
 */
import { FIRST_NAME, readPatch, startPatch, type Patch } from './patch.ts';

const PATCH = 'bongo:patch:';
const OPEN = 'bongo:open';
/** The steps of undo of the open patch. */
const STEPS = 'bongo:steps';
/** Deleted patches. */
const BIN = 'bongo:bin:';
const BIN_DAYS = 30;
const DAY = 24 * 60 * 60 * 1000;
/** How many steps of undo stay after a reload. With large patches, there is room for fewer. */
const KEPT_STEPS = [60, 20, 5];

export type PatchStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>;

export interface PatchName extends Pick<Patch, 'id' | 'name'> {
	/** This version cannot read the patch. */
	damaged?: boolean;
}

export interface Steps {
	past: Patch[];
	future: Patch[];
}

function parse(json: string | null): unknown {
	try {
		return JSON.parse(json ?? 'null');
	} catch {
		return null;
	}
}

export class PatchStore {
	/** What the browser could not save. */
	readonly #unsaved = new Map<string, string>();
	/** The open patch, as this page last read it or wrote it. */
	#open = { id: '', json: '' };

	constructor(
		private readonly storage: PatchStorage,
		/** Are the boxes of a new patch below each other? */
		private readonly column: () => boolean = () => false,
		/** Stays when the page loads again, but each tab has its own. */
		private readonly session?: PatchStorage
	) {}

	// ---- Entries ----

	#read(key: string): string | null {
		try {
			return this.#unsaved.get(key) ?? this.storage.getItem(key);
		} catch {
			return null;
		}
	}

	#write(key: string, value: string): boolean {
		try {
			this.storage.setItem(key, value);
			this.#unsaved.delete(key);
			return true;
		} catch {
			this.#unsaved.set(key, value);
			return false;
		}
	}

	#delete(key: string): void {
		this.#unsaved.delete(key);
		try {
			this.storage.removeItem(key);
		} catch {
			// The browser does not let the page use its storage, so there is nothing to remove.
		}
	}

	#ids(start: string): string[] {
		const keys = new Set(this.#unsaved.keys());
		try {
			for (let i = 0; i < this.storage.length; i++) keys.add(this.storage.key(i) ?? '');
		} catch {
			// Only the entries in memory are left.
		}
		return [...keys].filter((key) => key.startsWith(start)).map((key) => key.slice(start.length));
	}

	// ---- Patches ----

	/**
	 * Saves the open patch, if it is different from what this page last read or wrote. A tab where
	 * nothing changed must not write over the work of another tab.
	 * Gives false when some work is only in memory, for example because the storage is full.
	 */
	save(patch: Patch): boolean {
		const json = JSON.stringify(patch);
		if (patch.id !== this.#open.id) this.#write(OPEN, patch.id);
		if (patch.id !== this.#open.id || json !== this.#open.json) this.#write(PATCH + patch.id, json);
		this.#open = { id: patch.id, json };
		for (const [key, value] of [...this.#unsaved]) this.#write(key, value);
		return this.#unsaved.size === 0;
	}

	load(id: string): Patch | null {
		const patch = readPatch(parse(this.#read(PATCH + id)));
		return patch && { ...patch, id };
	}

	/** Loads a patch that the page opens now. */
	start(id: string): Patch | null {
		const patch = this.load(id);
		if (patch) {
			this.#write(OPEN, id);
			this.#open = { id, json: JSON.stringify(patch) };
		}
		return patch;
	}

	/**
	 * Another tab wrote an entry. Gives the new version of the open patch, if this page has no change
	 * of its own that is not saved.
	 */
	changed(key: string | null, open: Patch): Patch | null {
		if (key !== PATCH + open.id || JSON.stringify(open) !== this.#open.json) return null;
		return this.start(open.id);
	}

	/** All patches, by name. A damaged one has a name if a person can still find it in the text. */
	list(): PatchName[] {
		return this.#ids(PATCH)
			.map((id): PatchName => {
				const patch = this.load(id);
				if (patch) return { id, name: patch.name };
				const [, name = ''] = /"name":"([^"\\]*)"/.exec(this.#read(PATCH + id) ?? '') ?? [];
				return { id, name, damaged: true };
			})
			.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
	}

	/** A new patch with a name that no other patch has. */
	fresh(): Patch {
		const names = new Set([...this.list(), ...this.bin()].map(({ name }) => name));
		let number = 1;
		while (names.has(`${FIRST_NAME} ${number}`)) number++;
		return startPatch(`${FIRST_NAME} ${number}`, this.column());
	}

	/** The name, with a number after it when a different patch has the same name. */
	nameFor(name: string): string {
		const names = new Set(this.list().map((patch) => patch.name));
		let free = name;
		for (let number = 2; names.has(free); number++) free = `${name} (${number})`;
		return free;
	}

	/** The patch that was open the last time, or a new one. */
	open(): Patch {
		return this.start(this.#read(OPEN) ?? '') ?? this.fresh();
	}

	// ---- The bin ----

	/** Moves a patch to the bin. It stays there for some days. */
	remove({ id, name }: PatchName): void {
		const json = this.#read(PATCH + id);
		// First make room, because the storage can be full.
		this.#delete(PATCH + id);
		if (json) this.#write(BIN + id, JSON.stringify({ time: Date.now(), name, json }));
		if (this.#open.id === id) this.#open = { id: '', json: '' };
	}

	/** The deleted patches, the newest first. It removes those that are too old. */
	bin(): PatchName[] {
		const found: (PatchName & { time: number })[] = [];
		for (const id of this.#ids(BIN)) {
			const entry = parse(this.#read(BIN + id)) as { time?: number; name?: string } | null;
			const time = Number(entry?.time);
			if (Date.now() - time < BIN_DAYS * DAY) found.push({ id, name: entry?.name ?? '', time });
			else this.#delete(BIN + id);
		}
		return found.sort((a, b) => b.time - a.time).map(({ id, name }) => ({ id, name }));
	}

	/** Puts a patch from the bin back, and does not open it. */
	putBack(id: string): void {
		const entry = parse(this.#read(BIN + id)) as { json?: string } | null;
		this.#delete(BIN + id);
		if (entry?.json) this.#write(PATCH + id, entry.json);
	}

	// ---- Undo ----

	saveSteps(id: string, { past, future }: Steps): void {
		for (const most of KEPT_STEPS) {
			try {
				const steps = { id, past: past.slice(-most), future: future.slice(-most) };
				this.session?.setItem(STEPS, JSON.stringify(steps));
				return;
			} catch {
				// Try again with fewer steps.
			}
		}
	}

	/** The steps of undo from before the page loaded again. */
	steps(id: string): Steps {
		let saved: unknown = null;
		try {
			saved = parse(this.session?.getItem(STEPS) ?? null);
		} catch {
			// The browser does not let the page use its storage.
		}
		const steps = saved as { id?: string; past?: unknown[]; future?: unknown[] } | null;
		const read = (patches: unknown) =>
			(Array.isArray(patches) ? patches : []).map(readPatch).filter((patch) => patch !== null);
		return steps?.id === id
			? { past: read(steps.past), future: read(steps.future) }
			: { past: [], future: [] };
	}
}
