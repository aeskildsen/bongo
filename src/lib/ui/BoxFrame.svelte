<!-- The frame of a box on the canvas: its place, its name, and its sockets. -->
<script lang="ts">
	import type { LucideIcon } from '@lucide/svelte';
	import { tick, type Snippet } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { follow } from './drag.ts';
	import Port from './Port.svelte';
	import type { Stage } from './stage.svelte.ts';

	interface Props {
		stage: Stage;
		id: string;
		place: { x: number; y: number };
		toCanvas: (event: PointerEvent) => { x: number; y: number };
		icon: LucideIcon;
		tools?: Snippet;
		children: Snippet;
	}
	let { stage, id, place, toCanvas, icon, tools, children }: Props = $props();

	const name = $derived(stage.editor.nameOf(id));
	const takes = $derived(stage.editor.takes(id));
	const gives = $derived(stage.editor.gives(id));
	const Picture = $derived(icon);
	const carried = $derived(stage.carried === id);
	const STEP = 20;

	let dragged = false;
	/** The click after this press belongs to a cable. */
	let landed = false;
	let frame: HTMLElement;
	/** The box moves from each place that is not a control. A picture that you can drag in has "data-control". */
	function pointerdown(event: PointerEvent) {
		const control = (event.target as Element).closest('button, input, [data-control]');
		if (event.button || (control && !control.matches('.name'))) return;
		// A loose end of a cable accepts a click anywhere on a box.
		if (stage.end && !stage.end.pointer) {
			landed = true;
			setTimeout(() => (landed = false), 500);
			return void stage.land(id);
		}
		// A finger on the box moves the canvas. A finger on the name moves the box.
		if (event.pointerType === 'touch' && !control) return;
		dragged = false;
		const { x, y } = place;
		follow(
			event,
			(by) => stage.editor.moveBox(id, x + by.x, y + by.y),
			(moved) => {
				dragged = moved;
				if (!moved) return;
				const { y: dropped } = place;
				stage.settle();
				// A box that made room can go out of view.
				if (place.y !== dropped) {
					tick().then(() => frame.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
				}
			}
		);
	}

	/** A click on the name picks the box up. The next click on the canvas puts it down. */
	function click() {
		if (landed) return;
		if (dragged) return void (dragged = false);
		if (carried) return stage.cancel();
		stage.carried = id;
		stage.say(m.move_help());
	}

	function keydown(event: KeyboardEvent) {
		const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[
			event.key
		];
		if (!step) return;
		event.preventDefault();
		stage.editor.moveBox(id, place.x + step[0] * STEP, place.y + step[1] * STEP);
	}
</script>

<!-- The name is a button that moves the box with the keyboard. The pointer can use the whole box. -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	bind:this={frame}
	class={['box', 'plate', { carried, opened: stage.opened === id }]}
	style:left="{place.x}px"
	style:top="{place.y}px"
	style:width="{stage.widthOf(id)}px"
	style:--tint={stage.colorOf(id)}
	data-box={id}
	bind:clientHeight={stage.heights[id]}
	onpointerdown={pointerdown}
>
	<header>
		<button
			type="button"
			class="name flat"
			aria-label={m.move_box({ name })}
			aria-pressed={carried}
			onclick={click}
			onkeydown={keydown}
			onblur={() => stage.settle()}
		>
			<Picture size={26} aria-hidden="true" /><span>{name}</span>
		</button>
		{@render tools?.()}
	</header>
	<div class="body">{@render children()}</div>
	{#each takes as flow, index (flow)}
		<Port {stage} box={id} side="in" {flow} {index} {toCanvas} />
	{/each}
	{#if gives}<Port {stage} box={id} side="out" flow={gives} {toCanvas} />{/if}
</div>

<style>
	.box {
		position: absolute;
		outline: var(--stroke) solid var(--rim);
		touch-action: manipulation;
		cursor: grab;
		scroll-margin: 24px;
	}
	.opened {
		--rim: var(--ink);
		z-index: 5;
		outline-width: var(--stroke-this);
	}
	.body {
		padding: var(--space-3) var(--space-4) var(--space-6);
	}
	/* The dark edge makes the yellow visible on the canvas. */
	.carried {
		--rim: var(--active-edge);
		outline: var(--stroke-this) solid var(--active);
		box-shadow:
			0 0 0 6px var(--rim),
			0 10px 0 var(--rim),
			var(--float);
	}
	header {
		display: flex;
		gap: var(--space-2);
		padding: var(--space-4) var(--space-3) var(--space-3) var(--space-4);
	}
	header .name {
		--face: none;
		--face-hover: none;
		flex: 1;
		min-width: 0;
		border: 0;
		padding: 0;
		justify-content: start;
		font-weight: 700;
		text-align: left;
		line-height: 1.1;
		cursor: grab;
		touch-action: none;
	}
	.name span {
		overflow-wrap: anywhere;
	}
</style>
