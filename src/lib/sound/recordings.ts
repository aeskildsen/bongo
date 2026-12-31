/**
 * The sounds that a person recorded or took from a file. They are in the IndexedDB of this browser,
 * because they are too large for the storage of the patches. They never leave the browser.
 */
const NAME = 'bongo-recordings';
const SOUNDS = 'sounds';
/** The titles are apart, so that a list of them does not read all sounds. */
const TITLES = 'titles';

const done = <T>(request: IDBRequest<T>): Promise<T> =>
	new Promise((resolve, reject) => {
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});

async function use<T>(
	mode: IDBTransactionMode,
	action: (sounds: IDBObjectStore, titles: IDBObjectStore) => Promise<T>
): Promise<T> {
	const opening = indexedDB.open(NAME, 1);
	opening.onupgradeneeded = () => {
		opening.result.createObjectStore(SOUNDS);
		opening.result.createObjectStore(TITLES);
	};
	const database = await done(opening);
	try {
		const change = database.transaction([SOUNDS, TITLES], mode);
		const complete = new Promise<void>((resolve, reject) => {
			change.oncomplete = () => resolve();
			change.onabort = () => reject(change.error);
		});
		// The storage can be full at the end of the transaction, after the requests themselves worked.
		const [result] = await Promise.all([
			action(change.objectStore(SOUNDS), change.objectStore(TITLES)),
			complete
		]);
		return result;
	} finally {
		database.close();
	}
}

/** The names of the sounds, with their titles. A recording has an empty title. */
export const recordingTitles = (): Promise<[string, string][]> =>
	use('readonly', async (_, titles) => {
		const [names, texts] = await Promise.all([done(titles.getAllKeys()), done(titles.getAll())]);
		return names.map((name, i) => [String(name), String(texts[i])]);
	});
export const readRecording = (name: string): Promise<ArrayBuffer | undefined> =>
	use('readonly', (sounds) => done(sounds.get(name)));
export const writeRecording = (name: string, title: string, wav: ArrayBuffer): Promise<unknown> =>
	use('readwrite', (sounds, titles) =>
		Promise.all([done(sounds.put(wav, name)), done(titles.put(title, name))])
	);
export const deleteRecording = (name: string): Promise<unknown> =>
	use('readwrite', (sounds, titles) =>
		Promise.all([done(sounds.delete(name)), done(titles.delete(name))])
	);
