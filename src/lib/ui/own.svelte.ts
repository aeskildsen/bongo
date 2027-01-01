import { isOwn, ownNameFor, ownNumber } from '../recipe/samples.ts';
import { deleteRecording, recordingNames, writeRecording } from '../sound/recordings.ts';
import { forgetSound } from '../sound/sounds.ts';

/** The number of the last recording. */
const LAST = 'bongo:last-recording';

/**
 * A number of a deleted recording does not come back. A line with the old recording must not play
 * a new one.
 */
function nextNumber(names: string[]): number {
	let last = 0;
	try {
		last = Number(localStorage.getItem(LAST)) || 0;
	} catch {
		// The numbers that are there now are the best that Bongo knows.
	}
	const next = Math.max(last, ...names.map(ownNumber)) + 1;
	try {
		localStorage.setItem(LAST, String(next));
	} catch {
		// The next recording tries again.
	}
	return next;
}

/** The sounds that a person added in this browser, for all pickers. */
class Own {
	names: string[] = $state.raw([]);

	async load(): Promise<void> {
		try {
			this.names = (await recordingNames())
				.filter(isOwn)
				.sort((a, b) => ownNumber(a) - ownNumber(b) || a.localeCompare(b));
		} catch {
			// The browser does not let the page use its storage, so there are no sounds.
			this.names = [];
		}
	}
	/** Saves a sound. A recording has no title. Gives the name for a line. */
	async add(title: string | null, wav: ArrayBuffer): Promise<string> {
		const name = title === null ? `own_${nextNumber(this.names)}` : ownNameFor(title, this.names);
		await writeRecording(name, wav);
		await this.load();
		return name;
	}
	async remove(name: string): Promise<void> {
		await deleteRecording(name);
		forgetSound(name);
		await this.load();
	}
}
export const own = new Own();
