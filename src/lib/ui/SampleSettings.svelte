<!-- The settings of a recorded sound: the part that plays, its fade and its direction. -->
<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import type { Line } from '#lib/patch/patch.js';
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

	/** The part of the sound that fades. */
	const shown = $derived(
		settings.form === 0
			? m.sample_no_fade()
			: (settings.form < 0 ? m.sample_fades_out : m.sample_fades_in)({
					percent: Math.abs(settings.form) * 10
				})
	);
</script>

<div class="all">
	<Waveform {stage} {line} />
	<div class="form">
		<span aria-hidden="true">{m.sample_fade_out()}</span>
		<Range
			min={-10}
			max={10}
			step={1}
			middle
			value={settings.form}
			change={(value) => change('form', value)}
			flow="sound"
			aria-label={m.sample_form()}
			aria-valuetext={shown}
			onchange={() => stage.player.poke(line.id)}
		/>
		<span aria-hidden="true">{m.sample_fade_in()}</span>
	</div>
	<label>
		<input
			type="checkbox"
			class="sound"
			checked={settings.reverse === 1}
			onchange={(event) => {
				stage.editor.setReverse(line, event.currentTarget.checked);
				stage.player.poke(line.id);
			}}
		/>
		{m.sample_reverse()}
	</label>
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
	label {
		display: inline-flex;
		align-items: center;
		justify-self: start;
		gap: var(--space-3);
		min-height: var(--press);
	}
</style>
