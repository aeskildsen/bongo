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
	class={['box', { carried, opened: stage.opened === id }]}
	style:left="{place.x}px"
	style:top="{place.y}px"
	style:width="{stage.widthOf(id)}px"
	data-box={id}
	bind:clientHeight={stage.heights[id]}
	onpointerdown={pointerdown}
>
	<header style:background={stage.colorOf(id)}>
		<button
			type="button"
			class="name"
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
		background: var(--card);
		outline: 3px solid var(--ink);
		touch-action: manipulation;
		cursor: grab;
		scroll-margin: 24px;
	}
	.opened {
		z-index: 5;
		outline-width: 6px;
	}
	.body {
		padding: 10px 14px 26px;
	}
	.carried {
		outline: 6px solid var(--active);
	}
	header {
		display: flex;
		gap: 4px;
		padding: 12px 10px 8px 14px;
		border-bottom: 3px solid var(--ink);
	}
	.name {
		flex: 1;
		min-width: 0;
		border: 0;
		border-radius: 0;
		padding: 0;
		background: none;
		justify-content: start;
		gap: 8px;
		text-align: left;
		line-height: 1.1;
		cursor: grab;
		touch-action: none;
	}
	/* These buttons are on a color. */
	header :global(button.icon) {
		background: var(--card);
	}
	@media (hover: hover) {
		header :global(button.icon:hover:not(:disabled)) {
			background: var(--button-hover);
		}
		.name:hover:not(:disabled) {
			background: none;
		}
	}
	.name span {
		overflow-wrap: anywhere;
	}
</style>
