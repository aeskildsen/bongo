/**
 * The words of the recipes. A line is one word and its numbers.
 * A number is a note, a number of beats, a count, or an amount from 0 to 10.
 */

/** What flows through a cable: notes or sound. */
export type Flow = 'notes' | 'sound';
export type Category = 'make-notes' | 'change-notes' | 'make-sound' | 'change-sound';

export interface Param {
	name: string;
	min: number;
	max: number;
	start: number;
	step: number;
}

export interface Word {
	category: Category;
	/** What the word needs from above. */
	takes: Flow | null;
	gives: Flow;
	/** The numbers in the text. */
	numbers: Param[];
	/** Settings that are not in the text. The line shows them as a small picture. */
	settings: Param[];
	/** The text of a new line. */
	example: string;
	/** The word has a row of x and - in place of numbers. */
	pattern?: boolean;
	/** The word plays a recorded sound, which the line names. */
	sample?: boolean;
	/** The word gives each note a new number, or it moves the number that comes in. */
	number?: 'new' | 'moved';
}

const param = (name: string, min: number, max: number, start: number, step = 1): Param => ({
	name,
	min,
	max,
	start,
	step
});
/** A round is this number of beats. */
export const ROUND = 4;
const amount = param('amount', 0, 10, 5, 0.5);
const beats = (start: number) => param('beats', 0.125, 4, start, 0.125);

function kind(category: Category, takes: Flow | null, gives: Flow) {
	return (example: string, numbers: Param[] = [], settings: Param[] = []): Word => ({
		category,
		takes,
		gives,
		numbers,
		settings,
		example
	});
}
const makeNotes = kind('make-notes', null, 'notes');
const changeNotes = kind('change-notes', 'notes', 'notes');
const moveNumber = (example: string, numbers: Param[] = []): Word => ({
	...changeNotes(example, numbers),
	number: 'moved'
});
const makeSound = kind('make-sound', 'notes', 'sound');
const changeSound = kind('change-sound', 'sound', 'sound');

/** How fast a sound starts, how loud it stays and how long it fades. */
const sound = (name: string, start: number, stay: number, fade: number) =>
	makeSound(
		`${name} 5`,
		[amount],
		[
			param('start', 0, 10, start, 0.5),
			param('stay', 0, 10, stay, 0.5),
			param('fade', 0, 10, fade, 0.5),
			param('never', 0, 1, 0)
		]
	);
const effect = (name: string) => changeSound(`${name} 5`, [amount]);

export const WORDS: Record<string, Word> = {
	keys: makeNotes('keys 4', [param('octave', 1, 7, 4)]),
	// The number of ticks in one round, so that a larger number is faster.
	metro: makeNotes('metro 4', [param('ticks', 1, 32, 4)]),

	steps: { ...changeNotes('steps 48 60 - 55'), number: 'new' },
	beat: { ...changeNotes('beat x---x---'), pattern: true },
	up: moveNumber('up 7', [param('steps', -24, 24, 7)]),
	repeat: changeNotes(
		'repeat 3',
		[param('times', 1, 16, 3)],
		[param('gap', 0.0625, 2, 0.25, 0.0625)]
	),
	chord: changeNotes('chord 0 4 7'),
	chance: changeNotes('chance 5', [amount]),
	random: {
		...changeNotes('random 48 72', [param('lowest', 24, 96, 48), param('highest', 24, 96, 72)]),
		number: 'new'
	},
	major: moveNumber('major'),
	minor: moveNumber('minor'),
	penta: moveNumber('penta'),
	blues: moveNumber('blues'),
	wait: changeNotes('wait 1/2', [beats(0.5)]),

	sine: sound('sine', 2, 6, 5),
	saw: sound('saw', 2, 6, 4),
	square: sound('square', 0, 5, 4),
	organ: sound('organ', 2, 9, 2),
	strings: sound('strings', 6, 8, 6),
	talk: sound('talk', 4, 7, 5),
	robot: sound('robot', 2, 8, 6),
	bell: sound('bell', 0, 0, 8),
	pluck: sound('pluck', 0, 0, 8),
	wood: sound('wood', 0, 0, 7),
	kick: sound('kick', 0, 0, 4.5),
	snare: sound('snare', 0, 0, 3.5),
	hat: sound('hat', 0, 0, 2),
	noise: sound('noise', 1, 3, 3),
	// A recorded sound has a shape of its own, so it has a form in place of an envelope. Its number is
	// a place and not an amount, so it does not come from the word that was there before.
	sample: {
		...makeSound(
			'sample 0',
			[param('place', 0, 10, 0, 0.1)],
			[param('end', 0, 10, 10, 0.1), param('form', 0, 10, 5, 0.5), param('play', 0, 2, 0)]
		),
		sample: true
	},

	echo: changeSound('echo 1/2', [beats(0.5)], [param('feedback', 0, 10, 4, 0.5)]),
	pingpong: changeSound('pingpong 1/2', [beats(0.5)], [param('feedback', 0, 10, 6, 0.5)]),
	wobble: effect('wobble'),
	lowpass: effect('lowpass'),
	highpass: effect('highpass'),
	dirt: effect('dirt'),
	crush: effect('crush'),
	ring: effect('ring'),
	room: effect('room')
};

export const SCALES: Record<string, number[]> = {
	major: [0, 2, 4, 5, 7, 9, 11],
	minor: [0, 2, 3, 5, 7, 8, 10],
	penta: [0, 3, 5, 7, 10],
	blues: [0, 3, 5, 6, 7, 10]
};

export const findWord = (name: string): Word | null =>
	Object.hasOwn(WORDS, name) ? WORDS[name] : null;
