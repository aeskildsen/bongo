<!-- The arm of a metronome. It goes to the other side at each tick. -->
<script lang="ts">
	import type { Player } from '#lib/sound/player.svelte.js';
	import { onNoteHeard } from './lights.svelte.ts';

	let { player, line }: { player: Player; line: string } = $props();
	let right = $state(false);
	let lit = $state(false);
	$effect(() => {
		let off: ReturnType<typeof setTimeout>;
		return onNoteHeard(player, line, () => {
			right = !right;
			lit = true;
			clearTimeout(off);
			off = setTimeout(() => (lit = false), 90);
		});
	});
</script>

<svg viewBox="0 0 200 78" aria-hidden="true">
	<path class="body" d="M62 74L84 6H116L138 74Z" />
	<g class={{ right }}><path d="M100 70V14" /><circle class={{ lit }} cx="100" cy="28" r="9" /></g>
</svg>

<style>
	svg {
		display: block;
		height: 84px;
		margin: var(--space-1) auto var(--space-3);
	}
	path,
	circle {
		fill: var(--card);
		stroke: var(--ink);
		stroke-width: 4;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.body {
		fill: var(--well);
	}
	.lit {
		fill: var(--notes);
	}
	g {
		transform-origin: 100px 70px;
		rotate: -24deg;
	}
	.right {
		rotate: 24deg;
	}
	@media (prefers-reduced-motion: no-preference) {
		g {
			transition: rotate 110ms ease-out;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		g,
		.right {
			rotate: 0deg;
		}
	}
</style>
