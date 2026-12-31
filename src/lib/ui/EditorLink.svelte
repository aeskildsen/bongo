<!-- A ribbon from the open box to its recipe. It shows which box the recipe belongs to. -->
<script lang="ts">
	import type { Stage } from './stage.svelte.ts';

	let { stage, view }: { stage: Stage; view: HTMLElement } = $props();

	/** The recipe starts this far below the top of the canvas. The end of the ribbon is in its header. */
	const HEADER = 46;
	/** The ribbon leaves the box beside its name. */
	const NAME = 40;
	let seen = $state({ x: 0, y: 0, width: 0 });

	$effect(() => {
		const look = () => (seen = { x: view.scrollLeft, y: view.scrollTop, width: view.clientWidth });
		look();
		view.addEventListener('scroll', look, { passive: true });
		const size = new ResizeObserver(look);
		size.observe(view);
		return () => {
			view.removeEventListener('scroll', look);
			size.disconnect();
		};
	});

	const path = $derived.by(() => {
		const box = stage.rects().find(({ id }) => id === stage.opened);
		if (!box) return null;
		const end = { x: seen.x + seen.width, y: seen.y + HEADER };
		// The ribbon starts inside the box, so that there is no hole between them.
		const start = { x: Math.min(box.x + box.width - 20, end.x), y: box.y + NAME };
		const bend = Math.max(24, (end.x - start.x) / 2);
		return `M${start.x} ${start.y}C${start.x + bend} ${start.y} ${end.x - bend} ${end.y} ${end.x} ${end.y}`;
	});
</script>

{#if path}
	<svg aria-hidden="true" data-ribbon>
		<path class="edge" d={path} />
		<path d={path} />
	</svg>
{/if}

<style>
	svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}
	path {
		fill: none;
		stroke: var(--active);
		stroke-width: 9;
	}
	.edge {
		stroke: var(--ink);
		stroke-width: 14;
	}
</style>
