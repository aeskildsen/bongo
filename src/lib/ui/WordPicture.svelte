<script lang="ts">
	import { groupOf } from '#lib/recipe/samples.js';
	import { SAMPLE_ICONS, WORD_ICONS, WORD_PATHS } from './pictures.ts';

	interface Props {
		word: string;
		/** The recorded sound of a line. Its picture says more than that of the word. */
		sample?: string;
		size: number;
	}
	let { word, sample, size }: Props = $props();
	const Icon = $derived(
		word === 'sample' && sample ? SAMPLE_ICONS[groupOf(sample)] : WORD_ICONS[word]
	);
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
