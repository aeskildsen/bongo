<!-- A dot for each note that goes from one line of a recipe to the next. It is the same as on a cable. -->
<script lang="ts">
	import type { Player } from '#lib/sound/player.svelte.js';

	let { player, links }: { player: Player; links: [string, string][] } = $props();

	const DOT_TIME = 260;
	const MOST_DOTS = 40;
	let dots = $state.raw<{ id: number; y: number; far: number }[]>([]);
	let count = 0;
	let layer: HTMLElement;

	/** The middle of the sign of a line, or of a socket. */
	function placeOf(node: string): number | null {
		const element = layer.closest('[data-frame]')!.querySelector(`[data-node="${node}"]`);
		if (!element) return null;
		const { top, height } = element.getBoundingClientRect();
		return top + height / 2 - layer.getBoundingClientRect().top;
	}

	$effect(() => {
		const less = matchMedia('(prefers-reduced-motion: reduce)');
		const send = (node: string, delay: number) => {
			if (less.matches || !links.some(([from]) => from === node)) return;
			setTimeout(() => {
				if (!layer?.isConnected) return;
				const from = placeOf(node);
				for (const [source, target] of links) {
					const to = source === node ? placeOf(target) : null;
					if (from === null || to === null || dots.length >= MOST_DOTS) continue;
					dots = [...dots, { id: count++, y: from, far: to - from }];
				}
			}, delay);
		};
		player.noteListeners.add(send);
		return () => player.noteListeners.delete(send);
	});
</script>

<div bind:this={layer} aria-hidden="true">
	{#each dots as { id, y, far } (id)}
		<i
			data-dot
			style:top="{y}px"
			style:--far="{far}px"
			style:animation-duration="{DOT_TIME}ms"
			onanimationend={() => (dots = dots.filter((dot) => dot.id !== id))}
		></i>
	{/each}
</div>

<style>
	div {
		position: absolute;
		top: 0;
		left: var(--lane-notes);
		z-index: 2;
		pointer-events: none;
	}
	i {
		position: absolute;
		width: 16px;
		height: 16px;
		margin: calc(-1 * var(--space-3));
		background: var(--notes);
		border: var(--stroke) solid var(--card);
		border-radius: 50%;
		animation: go linear both;
	}
	@keyframes go {
		to {
			translate: 0 var(--far);
		}
	}
</style>
