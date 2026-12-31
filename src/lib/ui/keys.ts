/**
 * The keys of the computer that play notes, from left to right. The places are the same on all
 * keyboards, but the letters are not: the key right of L is Æ in Denmark and ; in England.
 */
export const KEY_CODES = [
	...['KeyA', 'KeyW', 'KeyS', 'KeyE', 'KeyD', 'KeyF', 'KeyT', 'KeyG', 'KeyY', 'KeyH', 'KeyU'],
	...['KeyJ', 'KeyK', 'KeyO', 'KeyL', 'KeyP', 'Semicolon', 'Quote']
];
const OTHER: Record<string, Record<string, string>> = {
	da: { Semicolon: 'Æ', Quote: 'Ø' },
	en: { Semicolon: ';', Quote: "'" }
};
export const letterOf = (code: string, locale: string): string =>
	code.startsWith('Key') ? code[3] : (OTHER[locale] ?? OTHER.en)[code];

/** Does this element use the letters itself? */
export const takesText = (target: EventTarget | null): boolean =>
	target instanceof Element &&
	target.matches(
		'input:not([type=range], [type=checkbox]), textarea, select, dialog *, [contenteditable]'
	);

export const isBlack = (key: number): boolean => [1, 3, 6, 8, 10].includes(key % 12);
/** One octave and the next C. */
export const NARROW_KEYS = 13;

/** The left side of a key, counted in white keys. A black key is between two white keys. */
export function keyPlace(key: number): number {
	const whites = KEY_CODES.slice(0, key).filter((_, other) => !isBlack(other)).length;
	return isBlack(key) ? whites - 0.32 : whites;
}
