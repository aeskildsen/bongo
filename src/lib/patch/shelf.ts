import { readRecipe } from '../recipe/recipe.ts';
import { WORDS, type Category, type Flow } from '../recipe/words.ts';
import { newBox, type Box } from './patch.ts';

/**
 * The boxes that a person can take. All boxes are of the same kind: only the recipe is different.
 * These names are for the code and the saved patches. The screen shows them in its own language.
 */
export const SHELF = {
	Keyboard: ['keys 4'],
	Metronome: ['metro 4'],
	Steps: ['metro 4', 'steps 48 48 60 - 55 - 58 60'],
	Beat: ['metro 16', 'beat x---x---'],
	Dice: ['chance 7', 'random 48 84', 'penta'],
	'Note changer': ['repeat 3', 'up 7'],
	'Sound maker': ['saw 3', 'lowpass 4'],
	Kick: ['kick 5'],
	Snare: ['snare 5'],
	Hat: ['hat 5'],
	Sample: [WORDS.sample.example],
	Echo: ['echo 1/2 3/4'],
	'Ping pong': ['pingpong 1/2'],
	Empty: ['']
} satisfies Record<string, string[]>;

export type ShelfName = keyof typeof SHELF;
export const SHELF_NAMES = Object.keys(SHELF) as ShelfName[];

export const takeFromShelf = (name: ShelfName, x: number, y: number): Box =>
	newBox(name, SHELF[name], x, y);

export interface ShelfBox {
	name: ShelfName;
	takes: Flow[];
	gives: Flow | null;
}

/** The boxes in the same four groups as the words of the recipes. The sockets decide the group. */
export const SHELF_GROUPS: Record<Category, ShelfBox[]> = {
	'make-notes': [],
	'change-notes': [],
	'make-sound': [],
	'change-sound': []
};
for (const name of SHELF_NAMES) {
	const { takes, gives } = readRecipe(takeFromShelf(name, 0, 0));
	if (gives) {
		SHELF_GROUPS[`${takes.includes(gives) ? 'change' : 'make'}-${gives}`].push({
			name,
			takes,
			gives
		});
	}
}
