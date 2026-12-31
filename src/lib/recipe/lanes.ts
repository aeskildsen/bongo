/** Where data and sound go between the lines of a recipe, for the picture beside the lines. */
import { inputOf, outputOf, type Recipe } from './recipe.ts';
import { findWord, type Flow } from './words.ts';

/** A lane can come from above, and it can continue below. */
export interface Lane {
	above: boolean;
	below: boolean;
}
export type Lanes = Record<Flow, Lane>;

/** Gives the lanes beside each line. A line that does nothing lets the lanes pass. */
export function lanesOf(box: { id: string; lines: { id: string }[] }, recipe: Recipe): Lanes[] {
	const lanes: Lanes[] = box.lines.map(() => ({
		notes: { above: false, below: false },
		sound: { above: false, below: false }
	}));
	const places = new Map(box.lines.map(({ id }, index) => [id, index]));
	places.set(inputOf(box.id, 'notes'), -1);
	places.set(inputOf(box.id, 'sound'), -1);
	places.set(outputOf(box.id), box.lines.length);
	const flows = new Map<string, Flow>(
		recipe.lines.map(({ id, instruction }) => [id, findWord(instruction.word)!.gives])
	);
	flows.set(inputOf(box.id, 'notes'), 'notes');
	flows.set(inputOf(box.id, 'sound'), 'sound');
	for (const [from, to] of recipe.links) {
		const [first, last] = [places.get(from)!, places.get(to)!];
		lanes.forEach((lane, index) => {
			const own = lane[flows.get(from)!];
			if (index > first && index <= last) own.above = true;
			if (index >= first && index < last) own.below = true;
		});
	}
	return lanes;
}
