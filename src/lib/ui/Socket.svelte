<!-- The picture of a socket: a square for data, a circle for sound. It is the same everywhere. -->
<script lang="ts">
	import type { Flow } from '#lib/recipe/words.js';

	/** The size is that of the color, without the edge. */
	let { flow, size = 16 }: { flow: Flow; size?: number } = $props();
</script>

<span class={flow} style:--size="{size}px" aria-hidden="true"></span>

<style>
	span {
		display: block;
		flex: none;
		box-sizing: content-box;
		width: var(--size);
		height: var(--size);
		border: calc(var(--size) / 6) solid var(--card);
		outline: calc(var(--size) / 8) solid var(--ink);
	}
	.notes {
		background: var(--notes);
	}
	.sound {
		background: var(--sound);
		border-radius: 50%;
	}
</style>
