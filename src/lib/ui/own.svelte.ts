import { m } from '../paraglide/messages.js';
import { isOwn, newOwnName, ownNumber, sampleLabel, type OwnKind } from '../recipe/samples.ts';
import { deleteRecording, recordingTitles, writeRecording } from '../sound/recordings.ts';
import { forgetShape } from '../sound/sounds.ts';

const LONGEST_TITLE = 24;

/** The sounds that a person added in this browser, for all pickers. */
class Own {
	#titles: Map<string, string> = $state.raw(new Map());
	readonly names = $derived(
		[...this.#titles.keys()].filter(isOwn).sort((a, b) => ownNumber(a) - ownNumber(b))
	);

	async load(): Promise<void> {
		try {
			this.#titles = new Map(await recordingTitles());
		} catch {
			// The browser does not let the page use its storage, so there are no sounds.
			this.#titles = new Map();
		}
	}
	titleOf(name: string): string {
		return this.#titles.get(name) ?? '';
	}
	async add(kind: OwnKind, title: string, wav: ArrayBuffer): Promise<string> {
		const name = newOwnName(kind, this.names);
		await writeRecording(name, title, wav);
		await this.load();
		return name;
	}
	async remove(name: string): Promise<void> {
		await deleteRecording(name);
		forgetShape(name);
		await this.load();
	}
}
export const own = new Own();

/** "Min hund.mp3" is "Min hund". */
export const titleOfFile = (name: string): string =>
	name
		.replace(/\.[^.]*$/, '')
		.trim()
		.slice(0, LONGEST_TITLE);

/** The name of a recorded sound on the screen. */
export function soundLabel(name: string | undefined): string {
	if (!isOwn(name)) return sampleLabel(name);
	const number = ownNumber(name);
	return (
		own.titleOf(name) ||
		(name.startsWith('file') ? m.file_name({ number }) : m.recording_name({ number }))
	);
}
