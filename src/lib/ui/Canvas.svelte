<!-- The large area with the boxes and their cables. -->
<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import BoxView from './BoxView.svelte';
	import Cables from './Cables.svelte';
	import { hasKeys } from './faces.ts';
	import { small } from './screen.ts';
	import SourceLink from './SourceLink.svelte';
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

	// The recipe takes a part of the canvas, and its box must not go behind it.
	$effect(() => {
		const id = stage.opened;
		if (!id || small.current) return;
		tick().then(() => {
			const box = area.querySelector(`[data-box="${id}"]`);
			box?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
		});
	});

	function toCanvas(event: MouseEvent) {
		const { left, top } = area.getBoundingClientRect();
		return { x: event.clientX - left, y: event.clientY - top };
	}

	/** A click on an empty place puts the carried box there, or lets a loose cable go. */
	function pointerup(event: PointerEvent) {
		if (event.button) return;
		if ((event.target as Element).closest('[data-box], button')) return;
		if (stage.carried) {
			const { x, y } = toCanvas(event);
			stage.editor.moveBox(stage.carried, x - 24, y - 24);
			stage.settle();
		}
		if (!stage.end?.pointer) stage.cancel();
	}
	/** A person who does something else does not want to move the box any more. */
	function pressAnywhere(event: PointerEvent) {
		if (!stage.carried) return;
		const control = (event.target as Element).closest('button, input, select, [data-box]');
		if (control && !control.closest(`[data-box="${stage.carried}"] .name`)) stage.carried = null;
	}

	/** Two fingers on a trackpad must not make the page larger, because the buttons then go away. */
	function noPinch(node: HTMLElement) {
		const wheel = (event: WheelEvent) => event.ctrlKey && event.preventDefault();
		node.addEventListener('wheel', wheel, { passive: false });
		return () => node.removeEventListener('wheel', wheel);
	}
</script>

<svelte:window onpointerdowncapture={pressAnywhere} />

<section
	bind:this={view}
	aria-label={m.canvas()}
	class={{ carrying: stage.carried !== null }}
	onpointerup={pointerup}
	onpointermove={(event) => {
		if (stage.end && !stage.end.pointer) stage.pointer = toCanvas(event);
	}}
	{@attach noPinch}
>
	<div bind:this={area} class="area" style:width="{width}px" style:height="{height}px">
		<SourceLink />
		<Cables {stage} />
		{#each patch.boxes as box (box.id)}
			<BoxView {stage} {box} {toCanvas} first={box.id === firstKeyboard} />
		{/each}
		<SpeakerBox {stage} {toCanvas} />
		<!-- The other boxes still work, so that a person can play while they change a sound. -->
		{#if stage.opened}<div class="shade" data-shade></div>{/if}
	</div>
</section>

<style>
	section {
		position: relative;
		overflow: auto;
		min-width: 0;
		/* The order of the layers in here does not change the rest of the page. */
		isolation: isolate;
	}
	.carrying {
		cursor: copy;
	}
	.area {
		position: relative;
		min-width: 100%;
		min-height: 100%;
		/* Only the link to the source is in the grid. The machines have places of their own. */
		display: grid;
		place-content: end;
	}
	/* It is above the sockets and the cables, and below the open box. */
	.shade {
		position: absolute;
		inset: 0;
		z-index: 4;
		background: var(--shade);
		pointer-events: none;
	}
</style>
