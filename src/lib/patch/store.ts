/**
 * Saves patches in the browser. Each patch has its own entry, so that a damaged patch does not
 * harm the others.
 */
import { FIRST_NAME, readPatch, startPatch, type Patch } from './patch.ts';

const PATCH = 'bongo:patch:';
const OPEN = 'bongo:open';

export type PatchStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>;

export type PatchName = Pick<Patch, 'id' | 'name'>;

export class PatchStore {
	constructor(
		private readonly storage: PatchStorage,
		/** Are the boxes of a new patch below each other? */
		private readonly column: () => boolean = () => false
	) {}

	/** Gives false when the browser does not save, for example because its storage is full. */
	save(patch: Patch): boolean {
		try {
			this.storage.setItem(PATCH + patch.id, JSON.stringify(patch));
			this.storage.setItem(OPEN, patch.id);
			return true;
		} catch {
			return false;
		}
	}

	load(id: string): Patch | null {
		try {
			const patch = readPatch(JSON.parse(this.storage.getItem(PATCH + id) ?? 'null'));
			return patch && { ...patch, id };
		} catch {
			return null;
		}
	}

	/** All patches that this version can read, by name. It leaves damaged ones where they are. */
	list(): PatchName[] {
		try {
			return Array.from({ length: this.storage.length }, (_, i) => this.storage.key(i))
				.filter((key) => key?.startsWith(PATCH))
				.map((key) => this.load(key!.slice(PATCH.length)))
				.filter((patch) => patch !== null)
				.map(({ id, name }) => ({ id, name }))
				.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
		} catch {
			return [];
		}
	}

	remove(id: string): void {
		try {
			this.storage.removeItem(PATCH + id);
		} catch {
			// The browser does not let the page use its storage, so there is nothing to remove.
		}
	}

	/** Puts a removed patch back, and does not open it. */
	putBack(patch: Patch): void {
		try {
			this.storage.setItem(PATCH + patch.id, JSON.stringify(patch));
		} catch {
			// The page tells the person when it cannot save.
		}
	}

	/** A new patch with a name that no other patch has. */
	fresh(): Patch {
		const names = new Set(this.list().map(({ name }) => name));
		let number = 1;
		while (names.has(`${FIRST_NAME} ${number}`)) number++;
		return startPatch(`${FIRST_NAME} ${number}`, this.column());
	}

	/** The patch that was open the last time, or a new one. */
	open(): Patch {
		try {
			return this.load(this.storage.getItem(OPEN) ?? '') ?? this.fresh();
		} catch {
			return startPatch(undefined, this.column());
		}
	}
}
