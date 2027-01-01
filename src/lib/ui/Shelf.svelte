<!--
	The menu of boxes, in groups. It is behind a button, because a person needs it only for a new box. Each box looks like the real one: its inputs are at the top, and its
	output is at the bottom. Click a box, or drag it to its place.
-->
<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import X from '@lucide/svelte/icons/x';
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
	import Socket from './Socket.svelte';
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
	<!-- It stays in its place and closes the menu, so that a person sees that they belong together. -->
	<button
		bind:this={button}
		type="button"
		class="new main"
		aria-expanded={shown}
		aria-controls="shelf"
		onclick={() => (shown ? close() : show())}
	>
		{#if shown}<X size={22} aria-hidden="true" />{:else}<Plus size={22} aria-hidden="true" />{/if}
		<span class="wide">{shown ? m.close() : m.new_machine()}</span>
	</button>
	<div id="shelf" class={['drawer', { hidden: dragged }]} hidden={!shown}>
		<div class="groups">
			<button type="button" class="group flat" data-kind={EMPTY} onclick={() => take(EMPTY)}>
				<span class="shape" aria-hidden="true"><b class="in">?</b><b class="out">?</b></span>
				{kindName(EMPTY)}
			</button>
			{#each groups as [group, title] (group)}
				<button
					type="button"
					class={['group', 'flat', { open: open === group }]}
					data-group={group}
					aria-expanded={open === group}
					aria-controls="shelf-boxes"
					onclick={() => (open = open === group ? null : group)}
				>
					<span class="shape" aria-hidden="true">{@render sockets(SHAPES[group], 9)}</span>
					{title()}
				</button>
			{/each}
		</div>
		<div id="shelf-boxes" hidden={open === null}>
			{#each open ? SHELF_GROUPS[open] : [] as box (box.name)}
				<button
					type="button"
					class={['box', 'plate', `gives-${box.gives}`]}
					data-kind={box.name}
					title={about(box)}
					onpointerdown={(event) => drag(box.name, event)}
					onclick={() => click(box.name)}
				>
					{@render sockets(box, 13)}
					{@render face(box.name)}
				</button>
			{/each}
		</div>
	</div>
</nav>
{#if dragged}
	<div class="box plate ghost" style:left="{dragged.at.x}px" style:top="{dragged.at.y}px">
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
{#snippet sockets({ takes, gives }: { takes: Flow[]; gives: Flow | null }, size: number)}
	{#each takes as flow (flow)}<i class="in"><Socket {flow} {size} /></i>{/each}
	{#if gives}<i class="out"><Socket flow={gives} {size} /></i>{/if}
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
		/* Also above the open menu. */
		z-index: 1;
		width: max-content;
		left: var(--space-5);
		/* Above the scroll bar. The canvas has free space at its end, so no box must stay below it. */
		bottom: var(--space-6);
		box-shadow: var(--raised), var(--float);
	}
	.drawer {
		position: absolute;
		width: max-content;
		inset: 0 auto 0 0;
		display: flex;
		background: var(--card);
		box-shadow: var(--float);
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
			animation: slide var(--calm) ease-out;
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
		gap: var(--space-2);
		width: 124px;
		padding: var(--space-3);
		/* The button is below the groups. */
		padding-bottom: calc(var(--press) + 2 * var(--space-6));
		overflow: auto;
	}
	.group {
		flex: none;
		flex-direction: column;
		gap: var(--space-4);
		min-height: 78px;
		padding: var(--space-4) var(--space-2) var(--space-3);
		line-height: 1.1;
	}
	.open {
		--face: var(--paper);
		--face-hover: var(--paper);
		border-color: var(--ink);
	}
	/* A small box. It has the same sockets as the boxes in the group. */
	.shape {
		position: relative;
		width: 52px;
		height: 26px;
		background: var(--card);
		border: var(--stroke) solid var(--line);
		border-radius: var(--round-small);
	}
	i,
	b {
		position: absolute;
		left: 8px;
	}
	/* The recipe decides the sockets, so the empty box does not have them yet. */
	b {
		width: 15px;
		height: 15px;
		font: 700 var(--text-tiny) / 1.25 var(--font);
		color: var(--on-strong);
		background: var(--ink);
		outline: var(--stroke) solid var(--card);
	}
	.in {
		top: -8px;
	}
	.out {
		bottom: -8px;
	}
	#shelf-boxes {
		display: flex;
		flex-direction: column;
		gap: calc(var(--space-6) + var(--space-3));
		width: min(220px, 100vw - 126px);
		padding: var(--space-6) var(--space-5);
		overflow: auto;
		background: var(--paper);
	}
	#shelf-boxes[hidden] {
		display: none;
	}
	/* It looks like the machine that you get. */
	.box {
		--face: var(--tint);
		--face-hover: var(--tint);
		position: relative;
		flex: none;
		justify-content: start;
		min-height: 56px;
		padding: 0 var(--space-4);
		font-weight: 700;
		background: var(--tint);
		border: var(--stroke) solid var(--rim);
		cursor: grab;
	}
	.gives-notes {
		--tint: var(--notes-soft);
	}
	.gives-sound {
		--tint: var(--sound-soft);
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
		gap: var(--space-3);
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
		/* The button is at the other side, where it can cover the last machine. */
		.groups {
			padding-bottom: var(--space-3);
		}
		#shelf-boxes {
			padding-bottom: calc(var(--press) + 2 * var(--space-6));
		}
	}
</style>
