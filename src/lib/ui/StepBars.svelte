<!-- The notes of a "steps" line. A high bar is a high note. The step that plays has a light. -->
<script lang="ts">
	import type { Line } from '#lib/patch/patch.js';
	import { parseLine } from '#lib/recipe/line.js';
	import type { Player } from '#lib/sound/player.svelte.js';
	import { StepLight } from './lights.svelte.ts';

	let { player, line }: { player: Player; line: Line } = $props();

	// svelte-ignore state_referenced_locally
	const light = new StepLight(player, () => line.id);
	const notes = $derived(parseLine(line.text).numbers);
	const sounding = $derived(notes.filter((note) => note !== null));
	const low = $derived(Math.min(...sounding));
	const span = $derived(Math.max(12, Math.max(...sounding) - low));
</script>

<div data-bars class="display" aria-hidden="true">
	{#each notes as note, step (step)}
		<span
			class={{ now: light.step === step, rest: note === null }}
			style:height="{note === null ? 8 : 25 + ((note - low) / span) * 75}%"
		></span>
	{/each}
</div>

<style>
	div {
		display: flex;
		align-items: end;
		gap: var(--space-1);
		height: 70px;
		padding: var(--space-3);
		margin-bottom: var(--space-2);
	}
	span {
		flex: 1;
		min-width: 2px;
		background: var(--notes);
	}
	.rest {
		background: var(--line);
	}
	.now {
		position: relative;
		background: var(--notes-lit);
		box-shadow: var(--lift);
		translate: 0 -3px;
	}
</style>
