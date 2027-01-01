/**
 * The sounds that a person recorded or took from a file. They are in the IndexedDB of this browser,
 * because they are too large for the storage of the patches. They never leave the browser.
 */
const NAME = 'bongo-recordings';
const SOUNDS = 'sounds';

const done = <T>(request: IDBRequest<T>): Promise<T> =>
	new Promise((resolve, reject) => {
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});

async function use<T>(
	mode: IDBTransactionMode,
	action: (sounds: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
	const opening = indexedDB.open(NAME, 1);
	opening.onupgradeneeded = () => opening.result.createObjectStore(SOUNDS);
	const database = await done(opening);
	try {
		const change = database.transaction(SOUNDS, mode);
		const complete = new Promise<void>((resolve, reject) => {
			change.oncomplete = () => resolve();
			change.onabort = () => reject(change.error);
		});
		// The storage can be full at the end of the transaction, after the request itself worked.
		const [result] = await Promise.all([done(action(change.objectStore(SOUNDS))), complete]);
		return result;
	} finally {
		database.close();
	}
}

export const recordingNames = async (): Promise<string[]> =>
	(await use('readonly', (sounds) => sounds.getAllKeys())).map(String);
export const readRecording = (name: string): Promise<ArrayBuffer | undefined> =>
	use('readonly', (sounds) => sounds.get(name));
export const writeRecording = (name: string, wav: ArrayBuffer): Promise<unknown> =>
	use('readwrite', (sounds) => sounds.put(wav, name));
export const deleteRecording = (name: string): Promise<unknown> =>
	use('readwrite', (sounds) => sounds.delete(name));
