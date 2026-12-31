<!-- The colors and the icons for a box. The first one of each follows the recipe. -->
<script lang="ts">
	import type { LucideIcon } from '@lucide/svelte';
	import Check from '@lucide/svelte/icons/check';
	import { m } from '#lib/paraglide/messages.js';
	import type { Box } from '#lib/patch/patch.js';
	import { COLOR_NAMES, colorLabel, colorValue } from './colors.ts';
	import { chosenIcon, ICON_NAMES, iconLabel, ownIcon } from './icons.ts';
	import type { Stage } from './stage.svelte.ts';

	let { stage, box }: { stage: Stage; box: Box } = $props();

	const chosen = $derived(colorValue(box.color) ? box.color : '');
	const chosenPicture = $derived(chosenIcon(box.icon) ? box.icon : '');
	const pictures = ['', ...ICON_NAMES];
	/** The Tab key stops only once on the icons. The arrow keys go from icon to icon. */
	// svelte-ignore state_referenced_locally
	let current = $state(Math.max(0, pictures.indexOf(box.icon)));
	function keydown(event: KeyboardEvent & { currentTarget: HTMLElement }) {
		const grid = event.currentTarget;
		const row = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
		const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -row, ArrowDown: row }[event.key];
		if (!step) return;
		event.preventDefault();
		if (pictures[current + step] !== undefined) current += step;
		grid.querySelectorAll('button')[current].focus();
	}
	const labelOf = (name: string) => (name ? colorLabel(name) : m.color_auto());
	const choose = (color: string) =>
		stage.editor.change(`color:${box.id}:${color}`, () => (box.color = color));
	const pictureLabelOf = (name: string) => (name ? iconLabel(name) : m.icon_auto());
	const choosePicture = (icon: string) =>
		stage.editor.change(`icon:${box.id}:${icon}`, () => (box.icon = icon));
</script>

<div class="look">
	<div role="group" class="colors" aria-label={m.color()}>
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
	<div role="toolbar" tabindex="-1" class="icons" aria-label={m.icon()} onkeydown={keydown}>
		{#each pictures as name, index (name)}
			{@render picture(name, index, chosenIcon(name) ?? ownIcon(box))}
		{/each}
	</div>
</div>

{#snippet picture(name: string, index: number, Picture: LucideIcon)}
	<button
		type="button"
		class="icon"
		aria-label={pictureLabelOf(name)}
		title={pictureLabelOf(name)}
		aria-pressed={name === chosenPicture}
		style:background={name === chosenPicture ? stage.colorOf(box.id) : undefined}
		tabindex={index === current ? 0 : -1}
		onfocus={() => (current = index)}
		onclick={() => choosePicture(name)}
	>
		<Picture size={26} aria-hidden="true" />
	</button>
{/snippet}

<style>
	.look {
		flex: none;
		display: grid;
		gap: 10px;
		max-height: 45dvh;
		overflow: auto;
		padding: 8px 10px;
		border-bottom: 3px solid var(--ink);
	}
	.colors,
	.icons {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(var(--press), 1fr));
		gap: 4px;
	}
	.icons button {
		background: none;
	}
	@media (hover: hover) {
		.icons button:hover {
			background: var(--button-hover);
		}
	}
	[aria-pressed='true'] {
		border-color: var(--ink);
	}
</style>
