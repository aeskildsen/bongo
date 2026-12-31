import { parseLine } from './line.ts';
import { findWord } from './words.ts';

/**
 * Where a new word does something. Data goes above the sound that uses it, and a sound goes above
 * the effects that have no sound. All other words go to the end.
 */
export function placeFor(name: string, texts: string[]): number {
	const words = texts.map((text) => findWord(parseLine(text).word));
	const word = findWord(name);
	const place = words.findIndex((other) => {
		if (word?.gives === 'notes') {
			return other?.takes === 'notes' && (word.takes === null || other.gives === 'sound');
		}
		return word?.takes === 'notes' && other?.takes === 'sound';
	});
	const hasSound = words.some((other) => other?.category === 'make-sound');
	if (place < 0 || (word?.gives === 'sound' && hasSound)) return texts.length;
	return place;
}
