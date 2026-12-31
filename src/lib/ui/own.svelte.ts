import { m } from '../paraglide/messages.js';
import { isOwn, newOwnName, ownNumber, sampleLabel } from '../recipe/samples.ts';
import { deleteRecording, recordingNames, writeRecording } from '../sound/recordings.ts';

/** The names of the recordings in this browser, for all pickers. */
class Own {
	names: string[] = $state.raw([]);

	async load(): Promise<void> {
		try {
			const names = await recordingNames();
			this.names = names.filter(isOwn).sort((a, b) => ownNumber(a) - ownNumber(b));
		} catch {
			// The browser does not let the page use its storage, so there are no recordings.
			this.names = [];
		}
	}
	async add(wav: ArrayBuffer): Promise<string> {
		const name = newOwnName(this.names);
		await writeRecording(name, wav);
		await this.load();
		return name;
	}
	async remove(name: string): Promise<void> {
		await deleteRecording(name);
		await this.load();
	}
}
export const own = new Own();

/** The name of a recorded sound on the screen. */
export const soundLabel = (name: string | undefined): string =>
	isOwn(name) ? m.recording_name({ number: ownNumber(name) }) : sampleLabel(name);
