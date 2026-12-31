<!-- The colors for the header of a box. The first one follows what the box gives. -->
<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import { m } from '#lib/paraglide/messages.js';
	import type { Box } from '#lib/patch/patch.js';
	import { COLOR_NAMES, colorLabel, colorValue } from './colors.ts';
	import type { Stage } from './stage.svelte.ts';

	let { stage, box }: { stage: Stage; box: Box } = $props();

	const chosen = $derived(colorValue(box.color) ? box.color : '');
	const labelOf = (name: string) => (name ? colorLabel(name) : m.color_auto());
	const choose = (color: string) =>
		stage.editor.change(`color:${box.id}:${color}`, () => (box.color = color));
</script>

<div role="group" aria-label={m.color()}>
	{#each ['', ...COLOR_NAMES] as name (name)}
		<button
			type="button"
			class="icon"
			aria-label={labelOf(name)}
			title={labelOf(name)}
			aria-pressed={name === chosen}
			style:background={colorValue(name) ?? stage.flowColorOf(box.id)}
			onclick={() => choose(name)}
		>
			{#if name === chosen}<Check aria-hidden="true" />{/if}
		</button>
	{/each}
</div>

<style>
	div {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		padding: 8px 10px;
		border-bottom: 3px solid var(--ink);
	}
	button {
		flex: 1;
	}
	[aria-pressed='true'] {
		border-color: var(--ink);
	}
</style>
