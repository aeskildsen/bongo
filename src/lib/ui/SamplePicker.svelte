<!--
	The recorded sounds for a line: first the groups, then the sounds of one group, as in the menu of
	machines. A click on a sound chooses it and plays it.
-->
<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import type { Line } from '#lib/patch/patch.js';
	import {
		groupOf,
		SAMPLE_GROUP_NAMES,
		SAMPLE_GROUPS,
		sampleLabel,
		sampleOf,
		type SampleGroup
	} from '#lib/recipe/samples.js';
	import { own } from './own.svelte.ts';
	import { SAMPLE_ICONS } from './pictures.ts';
	import RecordingList from './RecordingList.svelte';
	import { settings } from './settings.svelte.ts';
	import type { Stage } from './stage.svelte.ts';

	let { stage, line }: { stage: Stage; line: Line } = $props();

	const chosen = $derived(sampleOf(line.sample));
	const chosenGroup = $derived(groupOf(line.sample));
	let open = $state<SampleGroup | 'own' | null>(null);
	own.load();
	/** A person can always find and delete their recordings, also when they cannot make new ones. */
	const hasOwn = $derived(settings.recording || own.names.length > 0);
	const groups = $derived(
		[...(hasOwn ? (['own'] as const) : []), ...SAMPLE_GROUP_NAMES].map(
			(name) => [name, SAMPLE_ICONS[name]] as const
		)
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
		if (name !== chosen) stage.editor.setSample(line, name);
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
	{#if open === 'own' && hasOwn}
		<div role="group" aria-label={titles.own()} {@attach show}>
			<RecordingList {stage} {chosen} {choose} />
		</div>
	{:else if open}
		{#key open}
			<div role="group" class="sounds" aria-label={titles[open]()} {@attach show}>
				{#each open === 'own' ? [] : SAMPLE_GROUPS[open] as name (name)}
					<button
						type="button"
						lang="en"
						class={{ chosen: name === chosen }}
						aria-pressed={name === chosen}
						onclick={() => choose(name)}
					>
						{sampleLabel(name)}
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
	.groups,
	.sounds {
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
