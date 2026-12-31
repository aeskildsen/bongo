<!--
	The menu of boxes, in groups. It is behind a button, because a person needs it only for a new box. Each box looks like the real one: its inputs are at the top, and its
	output is at the bottom. Click a box, or drag it to its place.
-->
<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import { kindName } from '#lib/patch/names.js';
	import { tick } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import {
		SHELF,
		SHELF_GROUPS,
		takeFromShelf,
		type ShelfBox,
		type ShelfName
	} from '#lib/patch/shelf.js';
	import type { Category, Flow } from '#lib/recipe/words.js';
	import { follow } from './drag.ts';
	import { iconOf } from './faces.ts';
	import { BOX_WIDTH, freeSpot, type Point } from './geometry.ts';
	import type { Stage } from './stage.svelte.ts';

	let { stage, view }: { stage: Stage; view: HTMLElement | undefined } = $props();

	const groups: [Category, () => string][] = [
		['make-notes', m.make_notes],
		['change-notes', m.change_notes],
		['make-sound', m.make_sound],
		['change-sound', m.change_sound]
	];
	/** The sockets of each group, as a picture of what its boxes do. */
	const SHAPES: Record<Category, { takes: Flow[]; gives: Flow }> = {
		'make-notes': { takes: [], gives: 'notes' },
		'change-notes': { takes: ['notes'], gives: 'notes' },
		'make-sound': { takes: ['notes'], gives: 'sound' },
		'change-sound': { takes: ['sound'], gives: 'sound' }
	};
	/** The box for a recipe of your own. It has no sockets yet, so it is in no group. */
	const EMPTY: ShelfName = 'Empty';
	const IN: Record<Flow, () => string> = { notes: m.notes_in, sound: m.sound_in };
	const OUT: Record<Flow, () => string> = { notes: m.notes_out, sound: m.sound_out };
	const about = ({ takes, gives }: ShelfBox) =>
		[...takes.map((flow) => IN[flow]()), ...(gives ? [OUT[gives]()] : [])].join(', ');

	let shown = $state(false);
	let open = $state<Category | null>(null);
	/** The box that a person drags out of the menu now. */
	let dragged = $state<{ name: ShelfName; at: Point } | null>(null);
	let nav: HTMLElement;
	let button: HTMLElement;
	let ignoreClick = false;

	function close() {
		shown = false;
		open = null;
	}
	async function show() {
		shown = true;
		await tick();
		nav.querySelector<HTMLElement>('.group')?.focus();
	}

	/** Without a place, the box goes to the first free one. */
	async function take(name: ShelfName, place?: Point) {
		close();
		const seen = {
			x: view?.scrollLeft ?? 0,
			y: view?.scrollTop ?? 0,
			width: view?.clientWidth ?? 800
		};
		const width = name === 'Keyboard' ? stage.keysWidth : BOX_WIDTH;
		const { x, y } = place ?? freeSpot(stage.rects(), seen, { width, height: 250 });
		const box = takeFromShelf(name, Math.max(8, x), Math.max(24, y));
		stage.editor.addBox(box);
		await tick();
		const element = document.querySelector(`[data-box="${box.id}"]`);
		element?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
		element?.querySelector<HTMLElement>('.name')?.focus({ preventScroll: true });
	}

	function drag(name: ShelfName, event: PointerEvent) {
		ignoreClick = false;
		// A finger moves the menu, and a tap takes the box.
		if (event.button || event.pointerType === 'touch') return;
		follow(
			event,
			(_, { clientX, clientY }) => (dragged = { name, at: { x: clientX, y: clientY } }),
			(moved, { clientX, clientY, type }) => {
				dragged = null;
				if (!moved) return;
				ignoreClick = true;
				const under = document.elementFromPoint(clientX, clientY);
				if (type !== 'pointerup' || !view?.contains(under)) return;
				const { left, top } = view.getBoundingClientRect();
				take(name, {
					x: clientX - left + view.scrollLeft - 30,
					y: clientY - top + view.scrollTop - 30
				});
			}
		);
	}
	function click(name: ShelfName) {
		if (ignoreClick) ignoreClick = false;
		else take(name);
	}

	function keydown(event: KeyboardEvent) {
		if (event.key !== 'Escape' || !shown) return;
		event.stopPropagation();
		if (open) {
			nav.querySelector<HTMLElement>(`[data-group="${open}"]`)?.focus();
			open = null;
		} else {
			button.focus();
			close();
		}
	}
	function closeOutside(event: PointerEvent) {
		if (!nav.contains(event.target as Node)) close();
	}
</script>

<svelte:window onpointerdown={closeOutside} />

<!-- Escape works on all buttons in the menu. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<nav bind:this={nav} aria-label={m.shelf()} onkeydown={keydown}>
	<button
		bind:this={button}
		type="button"
		class="new"
		aria-expanded={shown}
		aria-controls="shelf"
		onclick={show}
	>
		<Plus size={22} aria-hidden="true" /><span class="wide">{m.new_machine()}</span>
	</button>
	<div id="shelf" class={['drawer', { hidden: dragged }]} hidden={!shown}>
		<div class="groups">
			<button type="button" class="group" data-kind={EMPTY} onclick={() => take(EMPTY)}>
				<span class="shape" aria-hidden="true"><b class="in">?</b><b class="out">?</b></span>
				{kindName(EMPTY)}
			</button>
			{#each groups as [group, title] (group)}
				<button
					type="button"
					class={['group', { open: open === group }]}
					data-group={group}
					aria-expanded={open === group}
					aria-controls="shelf-boxes"
					onclick={() => (open = open === group ? null : group)}
				>
					<span class="shape" aria-hidden="true">{@render sockets(SHAPES[group])}</span>
					{title()}
				</button>
			{/each}
		</div>
		<div id="shelf-boxes" hidden={open === null}>
			{#each open ? SHELF_GROUPS[open] : [] as box (box.name)}
				<button
					type="button"
					class={['box', `gives-${box.gives}`]}
					data-kind={box.name}
					title={about(box)}
					onpointerdown={(event) => drag(box.name, event)}
					onclick={() => click(box.name)}
				>
					{@render sockets(box)}
					{@render face(box.name)}
				</button>
			{/each}
		</div>
	</div>
</nav>
{#if dragged}
	<div class="box ghost" style:left="{dragged.at.x}px" style:top="{dragged.at.y}px">
		{@render face(dragged.name)}
	</div>
{/if}

{#snippet face(name: ShelfName)}
	{@render picture(iconOf(SHELF[name]))}<span>{kindName(name)}</span>
{/snippet}
{#snippet picture(Picture: ReturnType<typeof iconOf>)}<Picture
		size={24}
		aria-hidden="true"
	/>{/snippet}
{#snippet sockets({ takes, gives }: { takes: Flow[]; gives: Flow | null })}
	{#each takes as flow (flow)}<i class={['in', flow]}></i>{/each}
	{#if gives}<i class={['out', gives]}></i>{/if}
{/snippet}

<style>
	/* It takes no place from the canvas. */
	nav {
		position: absolute;
		z-index: 4;
		inset: 0 auto 0 0;
		width: 0;
	}
	.new {
		position: absolute;
		width: max-content;
		left: 14px;
		/* In the bar below the canvas, so that it covers no box. */
		bottom: -48px;
		padding: 0 18px 0 12px;
		min-height: var(--press);
		color: #fff;
		background: var(--ink);
	}
	@media (hover: hover) {
		.new:hover:not(:disabled) {
			background: #3d4152;
		}
	}
	.drawer {
		position: absolute;
		width: max-content;
		inset: 0 auto 0 0;
		display: flex;
		background: var(--card);
		border-top: 2px solid var(--ink);
		border-right: 2px solid var(--ink);
		box-shadow: 6px 0 14px #23252f33;
	}
	.drawer[hidden] {
		display: none;
	}
	/* While a person drags a box, the canvas below the drawer is free. */
	.drawer.hidden {
		visibility: hidden;
	}
	@media (prefers-reduced-motion: no-preference) {
		.drawer {
			animation: slide 0.18s ease-out;
		}
	}
	@keyframes slide {
		from {
			translate: -100%;
		}
	}
	.groups {
		display: flex;
		flex-direction: column;
		gap: 4px;
		width: 124px;
		padding: 10px 8px;
		overflow: auto;
	}
	.group {
		flex: none;
		flex-direction: column;
		gap: 9px;
		min-height: 78px;
		padding: 12px 4px 6px;
		font-size: 15px;
		line-height: 1.1;
		background: none;
	}
	.open,
	.open:hover:not(:disabled) {
		background: var(--paper);
		border-color: var(--ink);
	}
	/* A small box. It has the same sockets as the boxes in the group. */
	.shape {
		position: relative;
		width: 52px;
		height: 26px;
		background: var(--card);
		border: 2.5px solid var(--ink);
	}
	i {
		position: absolute;
		left: 9px;
		width: 13px;
		height: 13px;
		background: var(--sound);
		border: 2px solid var(--card);
		outline: 1.5px solid var(--ink);
		border-radius: 50%;
	}
	.notes {
		background: var(--notes);
		border-radius: 0;
	}
	/* The recipe decides the sockets, so the empty box does not have them yet. */
	b {
		position: absolute;
		left: 8px;
		width: 15px;
		height: 15px;
		font: 800 13px/15px system-ui;
		color: #fff;
		background: var(--ink);
		outline: 2px solid var(--card);
	}
	.in {
		top: -8px;
	}
	.out {
		bottom: -8px;
	}
	b.in {
		top: -9px;
	}
	b.out {
		bottom: -9px;
	}
	#shelf-boxes {
		display: flex;
		flex-direction: column;
		gap: 26px;
		width: min(220px, 100vw - 126px);
		padding: 24px 18px;
		overflow: auto;
		background: var(--paper);
		border-left: 2px solid var(--ink);
	}
	#shelf-boxes[hidden] {
		display: none;
	}
	.box {
		position: relative;
		flex: none;
		justify-content: start;
		gap: 10px;
		min-height: 56px;
		padding: 0 14px;
		font-weight: 600;
		background: var(--plain);
		border: 3px solid var(--ink);
		/* It is a box that you take, and not a button. */
		border-radius: 0;
		cursor: grab;
	}
	.gives-notes {
		background: var(--notes-soft);
	}
	.gives-sound {
		background: var(--sound-soft);
	}
	.box i {
		left: 14px;
		width: 18px;
		height: 18px;
	}
	.box .in {
		top: -11px;
	}
	.box .out {
		bottom: -11px;
	}
	.ghost {
		position: fixed;
		z-index: 20;
		display: flex;
		align-items: center;
		width: 180px;
		translate: -30px -28px;
		opacity: 0.85;
		pointer-events: none;
	}
	/* On a phone, the boxes are at the left, so a small button at the right covers less. */
	@media (max-width: 860px), (max-height: 500px) {
		.new {
			left: calc(100vw - 64px);
			bottom: 14px;
			width: 52px;
			min-height: 52px;
			padding: 0;
		}
	}
</style>
