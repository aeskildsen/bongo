import type { Instruction } from '../recipe/line.ts';
import { inputOf, outputOf, readRecipe, type LastWords, type Recipe } from '../recipe/recipe.ts';
import { SPEAKER, type Patch } from './patch.ts';

/** What the sound layer plays. A node without an instruction only passes its input on. */
export interface Graph {
	nodes: Map<string, Instruction | null>;
	links: [string, string][];
	/** The volume of the box outputs that give sound. */
	levels: Map<string, number>;
}

export function readPatchGraph(
	patch: Patch,
	lastWords: LastWords = new Map()
): Graph & { recipes: Map<string, Recipe> } {
	const nodes: Graph['nodes'] = new Map([[SPEAKER, null]]);
	const links: Graph['links'] = [];
	const levels: Graph['levels'] = new Map();
	const recipes = new Map<string, Recipe>();
	for (const box of patch.boxes) {
		const recipe = readRecipe(box, lastWords);
		recipes.set(box.id, recipe);
		// Both inputs always exist, so that an edit of the recipe does not stop an echo.
		nodes.set(inputOf(box.id, 'notes'), null);
		nodes.set(inputOf(box.id, 'sound'), null);
		nodes.set(outputOf(box.id), null);
		if (recipe.gives === 'sound') levels.set(outputOf(box.id), box.volume);
		for (const { id, instruction } of recipe.lines) nodes.set(id, instruction);
		links.push(...recipe.links);
	}
	// A cable stays in the patch when its socket is gone. It works again when the socket comes back.
	for (const { from, to } of patch.cables) {
		const flow = recipes.get(from)?.gives;
		if (!flow) continue;
		if (to === SPEAKER) {
			if (flow === 'sound') links.push([outputOf(from), SPEAKER]);
		} else if (recipes.get(to)?.takes.includes(flow)) {
			links.push([outputOf(from), inputOf(to, flow)]);
		}
	}
	return { nodes, links, levels, recipes };
}
