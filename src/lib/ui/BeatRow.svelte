<!-- The steps of a "beat" line as squares. A full square plays. The step that a person hears has a light. -->
<script lang="ts">
	import Minus from '@lucide/svelte/icons/minus';
	import Plus from '@lucide/svelte/icons/plus';
	import { m } from '#lib/paraglide/messages.js';
	import type { Line } from '#lib/patch/patch.js';
	import { parseLine, withStep } from '#lib/recipe/line.js';
	import IconButton from './IconButton.svelte';
	import { StepLight } from './lights.svelte.ts';
	import type { Stage } from './stage.svelte.ts';

	let { stage, line }: { stage: Stage; line: Line } = $props();

	const MOST_STEPS = 32;
	// svelte-ignore state_referenced_locally
	const light = new StepLight(stage.player, () => line.id);
	const steps = $derived(parseLine(line.text).numbers);
	/** The Tab key stops only once on the squares. The arrow keys go from square to square. */
	let current = $state(0);
	const stop = $derived(Math.min(current, steps.length - 1));

	function set(index: number, step: 'x' | '-' | '') {
		stage.editor.change(`step:${line.id}:${index}:${step}`, () => {
			line.text = withStep(line.text, index, step);
		});
	}
	function keydown(event: KeyboardEvent & { currentTarget: HTMLElement }) {
		const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8 }[event.key];
		if (!step) return;
		event.preventDefault();
		current = Math.max(0, Math.min(steps.length - 1, stop + step));
		event.currentTarget.querySelectorAll('button')[current].focus();
	}
</script>

<div class="row">
	<div class="squares" role="toolbar" tabindex="-1" aria-label={m.rhythm()} onkeydown={keydown}>
		{#each steps as step, index (index)}
			<button
				type="button"
				class={{ now: light.step === index, on: step !== null, other: index % 8 > 3 }}
				tabindex={index === stop ? 0 : -1}
				aria-pressed={step !== null}
				aria-label={m.step({ number: index + 1 })}
				onfocus={() => (current = index)}
				onclick={() => set(index, step === null ? 'x' : '-')}
			></button>
		{/each}
	</div>
	<div class="length">
		<IconButton
			icon={Minus}
			label={m.fewer_steps()}
			disabled={steps.length < 2}
			onclick={() => set(steps.length - 1, '')}
		/>
		<IconButton
			icon={Plus}
			label={m.more_steps()}
			disabled={steps.length >= MOST_STEPS}
			onclick={() => set(steps.length, '-')}
		/>
	</div>
</div>

<style>
	.row {
		margin-bottom: var(--space-3);
	}
	.squares {
		display: grid;
		grid-template-columns: repeat(8, 1fr);
		gap: var(--space-2);
	}
	.squares button {
		--face: var(--card);
		--face-hover: var(--button-hover);
		min-width: 0;
		padding: 0;
		border: var(--stroke-quiet) solid var(--line);
		border-radius: var(--round-small);
	}
	/* Groups of four make the beats easy to see. */
	.squares .other {
		--face: var(--line-soft);
	}
	.squares .on {
		--face: var(--notes);
		--face-hover: var(--notes);
	}
	/* The dark edge shows the place of the light also on an empty square. */
	.squares .now {
		position: relative;
		border: var(--stroke) solid var(--ink);
		box-shadow: var(--lift);
		translate: 0 -2px;
	}
	.squares .now.on {
		--face: var(--notes-lit);
		--face-hover: var(--notes-lit);
	}
	.length {
		display: flex;
		justify-content: end;
		gap: var(--space-2);
		margin-top: var(--space-3);
	}
</style>
