import { partsOfName, SAMPLE_GROUPS } from './samples.ts';
import { WORDS } from './words.ts';

/** Words that children write, in Danish and in English, and the word of the recipe for each. */
export const OTHER_WORDS: Record<string, string> = {
	klaver: 'keys',
	piano: 'keys',
	tangenter: 'keys',
	takt: 'metro',
	puls: 'metro',
	melodi: 'steps',
	melody: 'steps',
	trin: 'steps',
	rytme: 'beat',
	rhythm: 'beat',
	akkord: 'chord',
	gentag: 'repeat',
	tilfældig: 'random',
	terning: 'random',
	vent: 'wait',
	pause: 'wait',
	dur: 'major',
	mol: 'minor',
	tromme: 'kick',
	stortromme: 'kick',
	drum: 'kick',
	bas: 'saw',
	bass: 'saw',
	lilletromme: 'snare',
	bækken: 'hat',
	hihat: 'hat',
	støj: 'noise',
	vind: 'noise',
	wind: 'noise',
	klokke: 'bell',
	guitar: 'pluck',
	streng: 'pluck',
	træ: 'wood',
	fløjte: 'sine',
	flute: 'sine',
	savtak: 'saw',
	firkant: 'square',
	orgel: 'organ',
	violin: 'strings',
	strygere: 'strings',
	stemme: 'talk',
	voice: 'talk',
	optagelse: 'sample',
	recording: 'sample',
	lydklip: 'sample',
	ekko: 'echo',
	delay: 'echo',
	rum: 'room',
	reverb: 'room',
	mørk: 'lowpass',
	lys: 'highpass',
	beskidt: 'dirt'
};
/** So many letters are enough to find one of these words. */
const ENOUGH = 3;

/** The words that a person perhaps wants to write, best first. */
export function suggest(typed: string, most = 3): string[] {
	if (!typed) return [];
	const words = Object.keys(WORDS);
	const other = Object.keys(OTHER_WORDS)
		.filter((word) => word === typed || (typed.length >= ENOUGH && word.startsWith(typed)))
		.map((word) => OTHER_WORDS[word]);
	const starts = words.filter((word) => word.startsWith(typed) || typed.startsWith(word));
	const near = words
		.map((word) => ({ word, distance: distance(typed, word) }))
		.filter(
			({ word, distance }) => distance <= (Math.min(typed.length + 1, word.length) > 3 ? 2 : 1)
		)
		.sort((a, b) => a.distance - b.distance)
		.map(({ word }) => word);
	return [...new Set([...(OTHER_WORDS[typed] ? other : []), ...starts, ...other, ...near])].slice(
		0,
		most
	);
}

/** The recorded sounds that a person perhaps wants to write, best first. */
export function suggestSamples(typed: string, own: string[] = [], most = 3): string[] {
	const names = [...own, ...Object.values(SAMPLE_GROUPS).flat()];
	const has = typed.length >= 2 ? names.filter((name) => name.includes(typed)) : [];
	const near = names
		.map((name) => {
			// A person perhaps knows only the last part of a name.
			const [, short] = partsOfName(name);
			return { name, distance: Math.min(distance(typed, name), distance(typed, short)) };
		})
		.filter(({ distance }) => distance <= (typed.length > 3 ? 2 : 1))
		.sort((a, b) => a.distance - b.distance)
		.map(({ name }) => name);
	return (has.length ? has : near).slice(0, most);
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
