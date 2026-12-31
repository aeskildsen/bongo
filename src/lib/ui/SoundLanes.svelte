<!-- The sound between the lines of a recipe. Each lane has the shape of its sound, the same as a cable. -->
<script lang="ts">
	import type { Player } from '#lib/sound/player.svelte.js';
	import { onFrame } from './frame.ts';
	import { wavePath } from './geometry.ts';

	/** The links that carry sound, as pairs of node names. */
	let { player, links }: { player: Player; links: [string, string][] } = $props();

	/** The lane for data is near, so the wave is smaller than on a cable. */
	const SWING = 8;
	let paths = $state.raw<string[]>([]);

	function draw(svg: SVGSVGElement) {
		const frame = svg.closest('[data-frame]')!;
		const middle = (node: string) => {
			const place = frame.querySelector(`[data-sound="${node}"]`)?.getBoundingClientRect();
			return place && { x: place.left + place.width / 2, y: place.top + place.height / 2 };
		};
		return onFrame((still) => {
			const { left, top } = svg.getBoundingClientRect();
			paths = links.flatMap(([from, to]) => {
				const [start, end] = [middle(from), middle(to)];
				if (!start || !end) return [];
				const x = start.x - left;
				const wave = still ? null : player.wave(from);
				const [first, last] = [
					{ x, y: start.y - top },
					{ x, y: end.y - top }
				];
				return wave
					? wavePath(first, last, wave, SWING)
					: `M${first.x} ${first.y}L${last.x} ${last.y}`;
			});
		});
	}
</script>

<svg aria-hidden="true" {@attach draw}>
	{#each paths as path, index (index)}<path d={path} data-lane />{/each}
</svg>

<style>
	svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
		pointer-events: none;
	}
	path {
		fill: none;
		stroke: var(--sound);
		stroke-width: 5;
		stroke-linejoin: round;
	}
</style>
