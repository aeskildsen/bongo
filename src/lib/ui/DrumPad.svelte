<!-- A drum that you hit. It also moves when a note from a cable plays it. -->
<script lang="ts">
	import { boxName } from '#lib/patch/names.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { Box } from '#lib/patch/patch.js';
	import { inputOf } from '#lib/recipe/recipe.js';
	import type { Player } from '#lib/sound/player.svelte.js';
	import type { DrumName } from './faces.ts';
	import { onNoteHeard } from './lights.svelte.ts';

	let { player, box, drum }: { player: Player; box: Box; drum: DrumName } = $props();
	let hit = $state(false);

	$effect(() => {
		let off: ReturnType<typeof setTimeout>;
		return onNoteHeard(player, inputOf(box.id, 'notes'), () => {
			hit = true;
			clearTimeout(off);
			off = setTimeout(() => (hit = false), 90);
		});
	});
	/** The pointer going down is the hit. A click event comes too late for a drum. */
	function pointerdown(event: PointerEvent) {
		if (!event.button) play();
	}
	function click(event: MouseEvent) {
		// A keyboard or a screen reader makes a click without a pointer.
		if (event.detail === 0) play();
	}
	const play = () => player.poke(inputOf(box.id, 'notes'));
</script>

<button
	type="button"
	class={[drum, { hit }]}
	aria-label={m.hit({ name: boxName(box) })}
	title={m.hit({ name: boxName(box) })}
	onpointerdown={pointerdown}
	onclick={click}
>
	<svg viewBox="0 0 200 90" aria-hidden="true">
		{#if drum === 'kick'}
			<circle cx="100" cy="45" r="41" /><circle cx="100" cy="45" r="30" />
			<circle class="full" cx="100" cy="45" r="9" />
		{:else if drum === 'snare'}
			<path d="M42 28v34c0 28 116 28 116 0V28" /><ellipse cx="100" cy="28" rx="58" ry="19" />
			<path d="M62 48l10 28M86 51l10 30M114 51l-10 30M138 48l-10 28" />
		{:else}
			<ellipse cx="100" cy="36" rx="72" ry="13" /><ellipse cx="100" cy="54" rx="72" ry="13" />
			<path d="M100 4v82" />
		{/if}
	</svg>
</button>

<style>
	button {
		display: block;
		width: 100%;
		padding: 4px;
		border-color: transparent;
		background: var(--paper);
		touch-action: manipulation;
	}
	svg {
		display: block;
		height: 90px;
		margin: auto;
	}
	circle,
	ellipse,
	path {
		fill: var(--card);
		stroke: var(--ink);
		stroke-width: 4;
		stroke-linecap: round;
	}
	path {
		fill: none;
	}
	.full {
		fill: var(--ink);
	}
	.hit circle:not(.full),
	.hit ellipse {
		fill: var(--active);
	}
	@media (prefers-reduced-motion: no-preference) {
		.hit svg {
			scale: 0.94;
		}
	}
</style>
