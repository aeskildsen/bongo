<script lang="ts">
	import VolumeX from '@lucide/svelte/icons/volume-x';
	import type { Flow, Param } from '#lib/recipe/words.js';

	interface Props {
		label: string;
		/** The language of the label. The words of the recipes are English. */
		lang?: string;
		range: Pick<Param, 'min' | 'max' | 'step'>;
		value: number;
		/** The value as the person sees it, if it is not a plain number. */
		shown?: string;
		change: (value: number) => void;
		/** The volume of a box. At zero, a picture shows that there is no sound. */
		strong?: boolean;
		/** What the slider changes. Data has a different color from sound. */
		flow?: Flow;
	}
	let {
		label,
		lang,
		range,
		value,
		shown,
		change,
		strong = false,
		flow = 'sound'
	}: Props = $props();
</script>

<label class={{ strong }}>
	<span {lang}>{label}</span>
	<input
		type="range"
		class={flow}
		min={range.min}
		max={range.max}
		step={range.step}
		{value}
		aria-valuetext={shown}
		oninput={(event) => change(+event.currentTarget.value)}
	/>
	<span class="value" aria-hidden="true">
		{#if strong && value === 0}
			<VolumeX size={24} />
		{:else}
			{shown ?? Math.round(value * 100) / 100}
		{/if}
	</span>
</label>

<style>
	label {
		display: grid;
		grid-template-columns: 92px 1fr 4ch;
		align-items: center;
		gap: 8px;
		font-size: 15px;
	}
	.strong {
		font-weight: 700;
		border-top: 2px solid var(--plain);
	}
	.value {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	.value :global(svg) {
		display: block;
		margin-left: auto;
		color: var(--bad);
	}
	input {
		width: 100%;
		min-width: 0;
	}
	.notes {
		accent-color: var(--notes);
	}
</style>
