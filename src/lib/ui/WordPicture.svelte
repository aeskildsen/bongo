<script lang="ts">
	import { WORD_ICONS, WORD_PATHS } from './pictures.ts';

	let { word, size }: { word: string; size: number } = $props();
	const Icon = $derived(WORD_ICONS[word]);
</script>

{#if Icon}
	<Icon {size} aria-hidden="true" />
{:else}
	<svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
		<path d={WORD_PATHS[word]} />
	</svg>
{/if}

<style>
	path {
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
