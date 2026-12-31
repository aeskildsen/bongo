<!--
	A line from the open box to its recipe. It is thin and dark like the frames, so that it does not look
	like a cable. It is above all other boxes.
-->
<script lang="ts">
	import { onFrame } from './frame.ts';

	let { id }: { id: string } = $props();

	let path = $state('');

	/** The two ends are in different parts of the page, and both can move. So it looks at the real places. */
	function follow(svg: SVGSVGElement) {
		return onFrame(() => {
			const from = document.querySelector(`[data-box="${id}"] > header`)?.getBoundingClientRect();
			const to = document.querySelector('[data-frame] > header')?.getBoundingClientRect();
			if (!from || !to) return void (path = '');
			const { left, top } = svg.getBoundingClientRect();
			const start = { x: from.right - left, y: (from.top + from.bottom) / 2 - top };
			const end = { x: to.left - left, y: (to.top + to.bottom) / 2 - top };
			const bend = Math.max(20, (end.x - start.x) / 2);
			path = `M${start.x} ${start.y}C${start.x + bend} ${start.y} ${end.x - bend} ${end.y} ${end.x} ${end.y}`;
		});
	}
</script>

<svg aria-hidden="true" data-editor-line {@attach follow}>
	<path d={path} />
</svg>

<style>
	svg {
		position: absolute;
		inset: 0;
		z-index: 3;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}
	path {
		fill: none;
		stroke: var(--ink);
		stroke-width: 3;
	}
</style>
