<!-- The settings of a recorded sound: the part that plays, its form, and how it plays. -->
<script lang="ts">
	import Hand from '@lucide/svelte/icons/hand';
	import MoveRight from '@lucide/svelte/icons/move-right';
	import Repeat from '@lucide/svelte/icons/repeat';
	import { m } from '#lib/paraglide/messages.js';
	import type { Line } from '#lib/patch/patch.js';
	import { AGAIN, HOLD, WHOLE } from '#lib/sound/form.js';
	import Range from './Range.svelte';
	import type { Stage } from './stage.svelte.ts';
	import Waveform from './Waveform.svelte';

	interface Props {
		stage: Stage;
		line: Line;
		settings: Record<string, number>;
		change: (name: string, value: number) => void;
	}
	let { stage, line, settings, change }: Props = $props();

	const ways = [
		{ value: WHOLE, Picture: MoveRight, name: m.sample_whole },
		{ value: HOLD, Picture: Hand, name: m.sample_hold },
		{ value: AGAIN, Picture: Repeat, name: m.sample_again }
	];
	/** The person hears each change at once. */
	const hear = () => stage.player.poke(line.id);
	/** A press does not take the focus from the keys, so a person can continue to play. */
	const keepFocus = (event: MouseEvent) => event.preventDefault();
</script>

<div class="all">
	<Waveform {stage} {line} />
	<div class="form">
		<span aria-hidden="true">{m.sample_short()}</span>
		<Range
			min={0}
			max={10}
			step={0.5}
			value={settings.form}
			change={(value) => change('form', value)}
			flow="sound"
			aria-label={m.sample_form()}
			onchange={hear}
		/>
		<span aria-hidden="true">{m.sample_soft()}</span>
	</div>
	<div role="group" class="ways" aria-label={m.sample_play()}>
		{#each ways as { value, Picture, name } (value)}
			<button
				type="button"
				class={{ chosen: settings.play === value }}
				aria-pressed={settings.play === value}
				onmousedown={keepFocus}
				onclick={() => {
					change('play', value);
					hear();
				}}
			>
				<Picture size={24} aria-hidden="true" />
				{name()}
			</button>
		{/each}
	</div>
</div>

<style>
	.all {
		display: grid;
		gap: var(--space-4);
		max-width: 520px;
	}
	.form {
		display: grid;
		grid-template-columns: auto 1fr auto;
		align-items: center;
		gap: var(--space-3);
		font-size: var(--text-small);
		font-weight: 600;
	}
	.ways {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: var(--space-2);
	}
	button {
		flex-direction: column;
		gap: var(--space-1);
		min-width: 0;
		min-height: 54px;
		padding: var(--space-2) var(--space-1);
		font-size: var(--text-small);
		line-height: 1.1;
	}
</style>
