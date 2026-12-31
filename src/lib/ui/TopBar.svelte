<script lang="ts">
	import Play from '@lucide/svelte/icons/play';
	import Redo from '@lucide/svelte/icons/redo-2';
	import Square from '@lucide/svelte/icons/square';
	import Undo from '@lucide/svelte/icons/undo-2';
	import type { Snippet } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import type { PatchStore } from '#lib/patch/store.js';
	import LanguageMenu from './LanguageMenu.svelte';
	import PatchMenu from './PatchMenu.svelte';
	import Range from './Range.svelte';
	import { small } from './screen.ts';
	import type { Stage } from './stage.svelte.ts';

	interface Props {
		stage: Stage;
		store: PatchStore;
		/** Saves the open patch now. */
		save: () => void;
		/** The link to the source code. */
		source: Snippet;
		running: boolean;
	}
	let { stage, store, save, source, running = $bindable() }: Props = $props();
	const editor = $derived(stage.editor);

	function start() {
		running = true;
		stage.player.start();
	}
	/** Stops the clock and all sound, also echoes. It always works. */
	function stop() {
		running = false;
		stage.player.clock(false);
		stage.player.silence();
	}
</script>

<div class="bar">
	<h1 class="wide" lang="en">Bongo</h1>
	<PatchMenu {stage} {store} {save} {stop} {source} />
	<button type="button" class={{ running }} aria-pressed={running} onclick={start}>
		<Play fill="currentColor" size={20} aria-hidden="true" /><span class="wide">{m.start()}</span>
	</button>
	<button type="button" onclick={stop}>
		<Square fill="currentColor" size={18} aria-hidden="true" /><span class="wide">{m.stop()}</span>
	</button>
	<label>
		<span>{m.tempo()}</span>
		<span class="tempo">
			<Range
				min={40}
				max={240}
				value={editor.patch.tempo}
				change={(tempo) => editor.change('tempo', (patch) => (patch.tempo = tempo))}
			/>
		</span>
		<span class="number">{editor.patch.tempo}</span>
	</label>
	<button type="button" data-undo disabled={!editor.canUndo} onclick={() => editor.undo()}>
		<Undo size={20} aria-hidden="true" /><span class="wide">{m.undo()}</span>
	</button>
	<button type="button" disabled={!editor.canRedo} onclick={() => editor.redo()}>
		<Redo size={20} aria-hidden="true" /><span class="wide">{m.redo()}</span>
	</button>
	{#if !small.current}<LanguageMenu {save} />{/if}
</div>

<style>
	.bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-3);
		padding: var(--space-3) var(--space-4);
		background: var(--card);
	}
	h1 {
		margin: 0 var(--space-3) 0 0;
		font-size: var(--text-title);
	}
	.running {
		--face: var(--active);
		--face-hover: var(--active);
		border-color: var(--ink);
		box-shadow: var(--sunk);
	}
	label {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		min-height: var(--press);
	}
	.tempo {
		display: flex;
		width: 130px;
	}
	.number {
		min-width: 3ch;
		font-variant-numeric: tabular-nums;
	}
	@media (max-width: 860px), (max-height: 500px) {
		.bar {
			flex-wrap: nowrap;
			gap: var(--space-2);
			padding: var(--space-3);
		}
		.bar > button {
			padding: 0 var(--space-3);
		}
		label {
			flex: 1;
			min-width: 0;
			max-width: 220px;
			display: grid;
			grid-template-columns: 1fr auto;
			gap: 0 var(--space-2);
			font-size: var(--text-small);
			line-height: 1;
		}
		.tempo {
			grid-row: 2;
			grid-column: 1 / -1;
			width: 100%;
		}
	}
</style>
