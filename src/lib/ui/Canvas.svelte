<!-- The large area with the boxes and their cables. -->
<script lang="ts">
	import { untrack } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import BoxView from './BoxView.svelte';
	import Cables from './Cables.svelte';
	import { hasKeys } from './faces.ts';
	import SpeakerBox from './SpeakerBox.svelte';
	import type { Stage } from './stage.svelte.ts';

	let { stage, view = $bindable() }: { stage: Stage; view: HTMLElement | undefined } = $props();

	let area: HTMLElement;
	const patch = $derived(stage.editor.patch);
	const rects = $derived(stage.rects());
	const width = $derived(Math.max(...rects.map((rect) => rect.x + rect.width)) + 200);
	const height = $derived(Math.max(...rects.map((rect) => rect.y + rect.height)) + 200);
	const firstKeyboard = $derived(patch.boxes.find(hasKeys)?.id);

	// A box can become higher, for example when its recipe gets a line. The others make room.
	$effect(() => {
		JSON.stringify(stage.heights);
		untrack(() => stage.settle());
	});

	function toCanvas(event: MouseEvent) {
		const { left, top } = area.getBoundingClientRect();
		return { x: event.clientX - left, y: event.clientY - top };
	}

	/** A click on an empty place puts the carried box there, or lets a loose cable go. */
	function pointerup(event: PointerEvent) {
		if ((event.target as Element).closest('[data-box], button')) return;
		if (stage.carried) {
			const { x, y } = toCanvas(event);
			stage.editor.moveBox(stage.carried, x - 24, y - 24);
			stage.settle();
		}
		if (!stage.end?.pointer) stage.cancel();
	}
</script>

<section
	bind:this={view}
	aria-label={m.canvas()}
	class={{ carrying: stage.carried !== null }}
	onpointerup={pointerup}
>
	<div bind:this={area} class="area" style:width="{width}px" style:height="{height}px">
		<Cables {stage} />
		{#each patch.boxes as box (box.id)}
			<BoxView {stage} {box} {toCanvas} first={box.id === firstKeyboard} />
		{/each}
		<SpeakerBox {stage} {toCanvas} />
	</div>
</section>

<style>
	section {
		position: relative;
		overflow: auto;
		min-width: 0;
	}
	.carrying {
		cursor: copy;
	}
	.area {
		position: relative;
		min-width: 100%;
		min-height: 100%;
	}
</style>
