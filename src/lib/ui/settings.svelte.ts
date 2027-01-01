/** Settings of this browser. They are not a part of a patch. */
const LETTERS = 'bongo:letters';

function read(key: string): string | null {
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
}

/**
 * Features that are not ready for everyone. The address "?recording=on" switches one on. The browser
 * does not remember it, so the normal address always gives the normal Bongo.
 */
const readFeature = (name: string): boolean =>
	new URLSearchParams(globalThis.location?.search).get(name) === 'on';

class Settings {
	/** Can a person record sounds with the microphone? */
	readonly recording = readFeature('recording');

	#letters = $state(read(LETTERS) !== 'off');

	/**
	 * Do the letters always play notes? A person who speaks to the computer, or who hits keys by
	 * accident, can switch this off. The letters then play only while the piano has the focus.
	 */
	get letters(): boolean {
		return this.#letters;
	}
	set letters(on: boolean) {
		this.#letters = on;
		try {
			localStorage.setItem(LETTERS, on ? 'on' : 'off');
		} catch {
			// The setting stays until the page closes.
		}
	}
}

export const settings = new Settings();
