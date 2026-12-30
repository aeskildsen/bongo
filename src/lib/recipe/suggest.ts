import { WORDS } from './words.ts';

/** The words that a person perhaps wants to write, best first. */
export function suggest(typed: string, most = 3): string[] {
	if (!typed) return [];
	const words = Object.keys(WORDS);
	const starts = words.filter((word) => word.startsWith(typed) || typed.startsWith(word));
	const near = words
		.map((word) => ({ word, distance: distance(typed, word) }))
		.filter(
			({ word, distance }) => distance <= (Math.min(typed.length + 1, word.length) > 3 ? 2 : 1)
		)
		.sort((a, b) => a.distance - b.distance)
		.map(({ word }) => word);
	return [...new Set([...starts, ...near])].slice(0, most);
}

/** The number of letters to add, remove or change to get from one word to the other. */
function distance(a: string, b: string): number {
	let row = Array.from({ length: b.length + 1 }, (_, i) => i);
	for (let i = 1; i <= a.length; i++) {
		const next = [i];
		for (let j = 1; j <= b.length; j++) {
			next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
		}
		row = next;
	}
	return row[b.length];
}
