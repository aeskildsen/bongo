<!--
	The recorded sounds for a line: first the groups, then the sounds of one group, as in the menu of
	machines. The groups are tiles with pictures. The sounds are blue buttons with only a
	name, in the open group.
	A click on a sound chooses it and plays it.
-->
<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import type { Line } from '#lib/patch/patch.js';
	import { parseLine } from '#lib/recipe/line.js';
	import {
		groupOf,
		SAMPLE_GROUP_NAMES,
		SAMPLE_GROUPS,
		sampleOf,
		type SampleGroup
	} from '#lib/recipe/samples.js';
	import { SAMPLE_ICONS } from './pictures.ts';
	import RecordingList from './RecordingList.svelte';
	import SoundName from './SoundName.svelte';
	import type { Stage } from './stage.svelte.ts';

	let { stage, line }: { stage: Stage; line: Line } = $props();

	const sample = $derived(parseLine(line.text).sample);
	const chosen = $derived(sampleOf(sample));
	const chosenGroup = $derived(groupOf(sample));
	let open = $state<SampleGroup | 'own' | null>(null);
	const groups = (['own', ...SAMPLE_GROUP_NAMES] as const).map(
		(name) => [name, SAMPLE_ICONS[name]] as const
	);
	const titles: Record<SampleGroup | 'own', () => string> = {
		own: m.samples_own,
		drums: m.samples_drums,
		kicks: m.samples_kicks,
		cymbals: m.samples_cymbals,
		tabla: m.samples_tabla,
		hits: m.samples_hits,
		electric: m.samples_electric,
		bass: m.samples_bass,
		tones: m.samples_tones,
		robots: m.samples_robots,
		loops: m.samples_loops,
		odd: m.samples_odd
	};
	function choose(name: string) {
		if (name !== sample) stage.editor.setSample(line, name);
		stage.player.poke(line.id);
	}
	/** On a phone, the sounds can open below the edge of the screen. */
	const show = (list: HTMLElement) => list.scrollIntoView({ block: 'nearest' });
	/** A press does not take the focus from the keys, so a person can continue to play. */
	const keepFocus = (event: MouseEvent) => event.preventDefault();
</script>

<!-- The keys on the buttons in here do the same as a click. -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="picker" onmousedown={keepFocus}>
	<div role="group" class="groups" aria-label={m.sample()}>
		{#each groups as [name, Picture] (name)}
			<button
				type="button"
				class={{ chosen: open === name, has: chosenGroup === name }}
				aria-expanded={open === name}
				onclick={() => (open = open === name ? null : name)}
			>
				<Picture size={24} aria-hidden="true" />
				{titles[name]()}
			</button>
		{/each}
	</div>
	{#if open === 'own'}
		<div role="group" class="open" aria-label={titles.own()} {@attach show}>
			<RecordingList {stage} {chosen} {choose} />
		</div>
	{:else if open}
		{#key open}
			<div role="group" class="open sounds" aria-label={titles[open]()} {@attach show}>
				{#each SAMPLE_GROUPS[open] as name (name)}
					<button
						type="button"
						class={['sound', { chosen: name === chosen }]}
						aria-pressed={name === chosen}
						onclick={() => choose(name)}
					>
						<SoundName {name} />
					</button>
				{/each}
			</div>
		{/key}
	{/if}
</div>

<style>
	.picker {
		display: grid;
		gap: var(--space-4);
	}
	.groups {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(76px, 1fr));
		gap: var(--space-2);
	}
	button {
		min-width: 0;
		padding: var(--space-2) var(--space-1);
		font-size: var(--text-small);
		line-height: 1.1;
	}
	/* It is white with an ink edge, as the button of its group. */
	.open {
		padding: var(--space-3);
		background: var(--card);
		border: var(--stroke) solid var(--ink);
		border-radius: var(--round-press);
	}
	.sounds {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}
	/* A sound is blue and has no picture, so that it does not look like a group. */
	.open :global(.sound:not(.chosen)) {
		--face: var(--sound-soft);
		--face-hover: var(--sound-soft);
	}
	.open :global(.sound) {
		min-height: var(--press);
		padding: 0 var(--space-3);
	}
	.groups button {
		flex-direction: column;
		gap: var(--space-1);
		min-height: 54px;
	}
	/* The group of the sound that the line has now. */
	.has {
		--face: var(--sound-soft);
	}
</style>
