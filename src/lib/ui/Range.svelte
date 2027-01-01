<!-- The slider itself: a bar with a cap, the same in all browsers. Slider.svelte adds a label and a number. -->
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
		/** The bar becomes higher to the right. This is the shape of a volume. */
		wedge?: boolean;
		/** The color starts in the middle, for a value that goes two ways. */
		middle?: boolean;
	}
	let { min, max, value, change, flow, wedge = false, middle = false, ...rest }: Props = $props();
	const part = $derived(Math.max(0, Math.min(1, (value - min) / (max - min))));
</script>

<input
	type="range"
	class={[flow, { wedge, middle }]}
	{min}
	{max}
	{value}
	style:--part={part}
	oninput={(event) => change(+event.currentTarget.value)}
	{...rest}
/>

<style>
	input {
		--fill: var(--accent);
		--cap: 12px;
		--groove: 22px;
		--edge: var(--sunk);
		--corners: var(--round-small);
		/* The color ends below the middle of the cap. */
		--at: calc(var(--cap) / 2 + (100% - var(--cap)) * var(--part));
		--paint: linear-gradient(90deg, var(--fill) var(--at), var(--line-soft) 0);
		appearance: none;
		display: block;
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
	.middle {
		--paint: linear-gradient(
			90deg,
			var(--line-soft) min(50%, var(--at)),
			var(--fill) 0 max(50%, var(--at)),
			var(--line-soft) 0
		);
	}
	/* White covers the part above the diagonal. A clip would also cut the cap. The color starts one
	   pixel lower, and has no round corner on the left, so that it does not shine through. */
	.wedge {
		--edge: none;
		--paint:
			linear-gradient(to bottom right, var(--card) 50%, transparent calc(50% + 1px)) top / 100%
				calc(100% - 3px) no-repeat,
			linear-gradient(90deg, var(--fill) var(--at), var(--line-soft) 0) bottom / 100%
				calc(100% - 1px) no-repeat;
		--corners: 0 var(--round-small) var(--round-small) 0;
	}
	@media (pointer: coarse) {
		input {
			--cap: 18px;
		}
	}
	/* Each browser has its own names, and one name that it does not know stops the whole rule. */
	input::-webkit-slider-runnable-track {
		height: var(--groove);
		background: var(--paint);
		border-radius: var(--corners);
		box-shadow: var(--edge);
	}
	input::-moz-range-track {
		height: var(--groove);
		background: var(--paint);
		border-radius: var(--corners);
		box-shadow: var(--edge);
	}
	input::-webkit-slider-thumb {
		appearance: none;
		box-sizing: border-box;
		width: var(--cap);
		height: 28px;
		margin-top: calc((var(--groove) - 28px) / 2);
		background: var(--card);
		border: var(--stroke) solid var(--ink);
		border-radius: var(--round-small);
	}
	input::-moz-range-thumb {
		box-sizing: border-box;
		width: var(--cap);
		height: 28px;
		background: var(--card);
		border: var(--stroke) solid var(--ink);
		border-radius: var(--round-small);
	}
</style>
