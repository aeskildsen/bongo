/** Where data goes between the lines of a recipe, for the picture beside the lines. */
import { inputOf, outputOf, type Recipe } from './recipe.ts';
import { findWord, type Flow } from './words.ts';

/** The lane can come from above, and it can continue below. */
export interface Lane {
	above: boolean;
	below: boolean;
}

/** The links of a recipe that carry data, or those that carry sound. */
export function linksOf(box: { id: string }, recipe: Recipe, flow: Flow): Recipe['links'] {
	const sources = new Set([inputOf(box.id, flow)]);
	for (const { id, instruction } of recipe.lines) {
		if (findWord(instruction.word)!.gives === flow) sources.add(id);
	}
	return recipe.links.filter(([from]) => sources.has(from));
}

/** Gives the data lane beside each line. A line that does nothing lets the lane pass. */
export function dataLanes(box: { id: string; lines: { id: string }[] }, recipe: Recipe): Lane[] {
	const places = new Map(box.lines.map(({ id }, index) => [id, index]));
	places.set(inputOf(box.id, 'notes'), -1);
	places.set(outputOf(box.id), box.lines.length);
	const spans = linksOf(box, recipe, 'notes').map((link) => link.map((node) => places.get(node)!));
	return box.lines.map((_, index) => ({
		above: spans.some(([first, last]) => index > first && index <= last),
		below: spans.some(([first, last]) => index >= first && index < last)
	}));
}
