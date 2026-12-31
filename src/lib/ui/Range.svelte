<!-- The slider itself: a groove with a cap, the same in all browsers. Slider.svelte adds a label and a number. -->
<script lang="ts">
	import type { HTMLInputAttributes } from 'svelte/elements';
	import type { Flow } from '#lib/recipe/words.js';

	interface Props extends Omit<HTMLInputAttributes, 'type' | 'value' | 'min' | 'max' | 'class'> {
		min: number;
		max: number;
		value: number;
		change: (value: number) => void;
		/** What it changes. The tempo is not data and not sound. */
		flow?: Flow;
	}
	let { min, max, value, change, flow, ...rest }: Props = $props();
	const part = $derived(Math.max(0, Math.min(1, (value - min) / (max - min))));
</script>

<input
	type="range"
	class={flow}
	{min}
	{max}
	{value}
	style:--part={part}
	oninput={(event) => change(+event.currentTarget.value)}
	{...rest}
/>

<style>
	input {
		--fill: var(--ink);
		--cap: 16px;
		--groove: 8px;
		/* The color ends below the middle of the cap. */
		--at: calc(var(--cap) / 2 + (100% - var(--cap)) * var(--part));
		--paint: linear-gradient(90deg, var(--fill) var(--at), var(--line-soft) 0);
		appearance: none;
		width: 100%;
		min-width: 0;
		min-height: 32px;
		margin: 0;
		background: none;
		border-radius: var(--round-press);
		/* A finger that goes up or down moves the page, and to the side it moves the slider. */
		touch-action: pan-y;
		cursor: pointer;
	}
	.sound {
		--fill: var(--sound);
	}
	.notes {
		--fill: var(--notes);
	}
	@media (pointer: coarse) {
		input {
			--cap: 22px;
		}
	}
	/* Each browser has its own names, and one name that it does not know stops the whole rule. */
	input::-webkit-slider-runnable-track {
		height: var(--groove);
		background: var(--paint);
		border-radius: var(--round-small);
		box-shadow: var(--sunk);
	}
	input::-moz-range-track {
		height: var(--groove);
		background: var(--paint);
		border-radius: var(--round-small);
		box-shadow: var(--sunk);
	}
	input::-webkit-slider-thumb {
		appearance: none;
		box-sizing: border-box;
		width: var(--cap);
		height: 26px;
		margin-top: calc((var(--groove) - 26px) / 2);
		background: linear-gradient(var(--fill), var(--fill)) center / 4px 100% no-repeat var(--card);
		border: var(--stroke) solid var(--ink);
		border-radius: var(--round-small);
	}
	input::-moz-range-thumb {
		box-sizing: border-box;
		width: var(--cap);
		height: 26px;
		background: linear-gradient(var(--fill), var(--fill)) center / 4px 100% no-repeat var(--card);
		border: var(--stroke) solid var(--ink);
		border-radius: var(--round-small);
	}
</style>
