<!-- How much sound comes out. Its wedge does not look like the settings of a recipe, because it is not one. -->
<script lang="ts">
	import Volume from '@lucide/svelte/icons/volume-2';
	import VolumeX from '@lucide/svelte/icons/volume-x';
	import { m } from '#lib/paraglide/messages.js';
	import Range from './Range.svelte';

	interface Props {
		value: number;
		change: (value: number) => void;
		/** It is next to the socket that the sound comes out of. */
		out?: boolean;
	}
	let { value, change, out = false }: Props = $props();
</script>

<label class={{ out, silent: value === 0 }} title={m.volume()}>
	<span class="picture">
		{#if value === 0}<VolumeX size={24} aria-hidden="true" />
		{:else}<Volume size={24} aria-hidden="true" />{/if}
		<span class="hidden">{m.volume()}</span>
	</span>
	<Range wedge flow="sound" min={0} max={10} step={0.5} {value} {change} />
	<span class="value" aria-hidden="true">{value}</span>
</label>

<style>
	/* The columns are the same as in Slider.svelte, so that all sliders of a machine are in line. */
	label {
		display: grid;
		grid-template-columns: 92px 1fr 4ch;
		align-items: center;
		gap: var(--space-3);
		min-height: 40px;
		/* This is always the last row, and it goes down to the edge of the machine. */
		margin-bottom: calc(-1 * var(--space-4));
	}
	.picture {
		display: flex;
	}
	/* The socket has the left part of the row. */
	.out .picture {
		justify-content: end;
	}
	.silent .picture {
		color: var(--bad);
	}
	.value {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
</style>
