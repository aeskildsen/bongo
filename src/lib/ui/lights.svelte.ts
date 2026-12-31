import type { Player } from '../sound/player.svelte.ts';

/** Calls "show" at the moment when a person hears the note. Use it in an effect. */
export function onNoteHeard(
	player: Player,
	node: string,
	show: (midi: number) => void
): () => void {
	const listener = (from: string, delay: number, midi: number) => {
		if (from === node) setTimeout(() => show(midi), delay);
	};
	player.noteListeners.add(listener);
	return () => player.noteListeners.delete(listener);
}

/** The last number that left a line. A change of the text removes it, because it is then old. */
export class LastNumber {
	midi = $state<number | null>(null);

	constructor(player: Player, line: () => { id: string; text: string }) {
		$effect(() => {
			const { id, text } = line();
			this.midi = null;
			return onNoteHeard(player, id, (midi) => {
				if (line().text === text) this.midi = midi;
			});
		});
	}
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
