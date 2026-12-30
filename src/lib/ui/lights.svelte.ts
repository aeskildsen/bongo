import type { Player } from '../sound/player.svelte.ts';

/** Calls "show" at the moment when a person hears the note. Use it in an effect. */
export function onNoteHeard(player: Player, node: string, show: () => void): () => void {
	const listener = (from: string, delay: number) => {
		if (from === node) setTimeout(show, delay);
	};
	player.noteListeners.add(listener);
	return () => player.noteListeners.delete(listener);
}

/** The step of a row that a person hears now, or -1. */
export class StepLight {
	step = $state(-1);
	#off: ReturnType<typeof setTimeout> | undefined;

	constructor(player: Player, line: () => string) {
		$effect(() => {
			const node = line();
			const listener = (from: string, delay: number, step: number) => {
				if (from !== node) return;
				setTimeout(() => {
					this.step = step;
					clearTimeout(this.#off);
					this.#off = setTimeout(() => (this.step = -1), 1500);
				}, delay);
			};
			player.stepListeners.add(listener);
			return () => player.stepListeners.delete(listener);
		});
	}
}
