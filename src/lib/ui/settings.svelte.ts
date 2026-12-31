/** Settings of this browser. They are not a part of a patch. */
const LETTERS = 'bongo:letters';

function read(key: string): string | null {
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
}

class Settings {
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
