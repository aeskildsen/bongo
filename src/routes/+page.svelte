<script lang="ts">
	import Undo from '@lucide/svelte/icons/undo-2';
	import { onMount, tick, untrack } from 'svelte';
	import { pushState, replaceState } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { m } from '#lib/paraglide/messages.js';
	import { Editor } from '#lib/patch/editor.svelte.js';
	import { fromHash, hasPatch } from '#lib/patch/share.js';
	import type { Patch } from '#lib/patch/patch.js';
	import { PatchStore } from '#lib/patch/store.js';
	import { Player } from '#lib/sound/player.svelte.js';
	import Canvas from '#lib/ui/Canvas.svelte';
	import EditorLine from '#lib/ui/EditorLine.svelte';
	import { takesText } from '#lib/ui/keys.js';
	import { own } from '#lib/ui/own.svelte.js';
	import RecipePanel from '#lib/ui/RecipePanel.svelte';
	import { narrow, small } from '#lib/ui/screen.js';
	import SharedNote from '#lib/ui/SharedNote.svelte';
	import Shelf from '#lib/ui/Shelf.svelte';
	import { Stage } from '#lib/ui/stage.svelte.js';
	import TopBar from '#lib/ui/TopBar.svelte';

	const SAVE_DELAY = 150;
	own.load();
	const store = new PatchStore(localStorage, () => narrow.current, sessionStorage);
	const player = new Player();
	const first = store.open();
	const editor = new Editor(first, store.steps(first.id));
	const stage = new Stage(editor, player);
	let running = $state(false);
	let saved = $state(true);
	let view = $state<HTMLElement>();

	/** The sound is usually there at once. Only a longer time needs a message. */
	let slow = $state(false);
	$effect(() => {
		if (player.state !== 'starting') return;
		const timer = setTimeout(() => (slow = true), 500);
		return () => {
			clearTimeout(timer);
			slow = false;
		};
	});
	/** What a person must do next stays on the screen until they do it. */
	const next = $derived(
		stage.carried ? m.move_help() : stage.end && !stage.end.pointer ? m.cable_help() : ''
	);
	const message = $derived(slow ? m.sound_starting() : stage.message || next);

	// An open recipe is a step in the history, so the back button closes it.
	let leaving = false;
	$effect(() => {
		const open = stage.opened !== null;
		untrack(() => {
			if (leaving) return;
			// The full address keeps a shared patch, so that a reload opens it again.
			if (open && !page.state.recipe)
				pushState(resolve(`/${location.search}${location.hash}` as '/'), { recipe: true });
			else if (!open && page.state.recipe) {
				leaving = true;
				history.back();
			}
		});
	});
	$effect(() => {
		if (page.state.recipe) return;
		untrack(() => {
			// The person opened a different recipe before the browser was ready.
			if (leaving && stage.opened)
				pushState(resolve(`/${location.search}${location.hash}` as '/'), { recipe: true });
			else if (stage.opened) stage.close();
			leaving = false;
		});
	});
	player.preload();

	const openBox = $derived(stage.opened === null ? undefined : editor.box(stage.opened));

	/** On a small screen, an open recipe takes all the place below the top bar. */
	const covered = $derived(small.current && openBox !== undefined);

	/** The patch from a link. It is not saved until the person keeps it. */
	let sharedId = $state('');
	const isShared = $derived(editor.patch.id === sharedId);
	/** The page started with a link. A new visitor must not get an extra patch that they never saw. */
	let opening = hasPatch(location.hash);
	/** The address that the back button can show again after the person chose. */
	let oldHash = '';

	const save = () => {
		if (!isShared && !opening) saved = store.save($state.snapshot(editor.patch));
	};
	async function openShared() {
		const { hash } = location;
		if (!hasPatch(hash)) return;
		if (hash === oldHash) return clearAddress();
		const patch = await fromHash(hash);
		// A different link came while this one opened.
		if (hash !== location.hash) return;
		const isFirst = opening;
		opening = false;
		if (!patch) {
			save();
			clearAddress();
			stage.say(m.share_damaged(), 10_000);
			return;
		}
		if (!isFirst) leave();
		patch.name = store.nameFor(patch.name);
		sharedId = patch.id;
		change(patch);
	}
	onMount(openShared);

	function change(patch: Patch) {
		running = false;
		player.clock(false);
		player.silence();
		stage.cancel();
		stage.opened = null;
		editor.open(patch);
	}
	/** After the choice, a reload must open the patches of this browser. */
	function clearAddress() {
		oldHash = page.state.recipe ? location.hash : '';
		if (hasPatch(location.hash)) replaceState(resolve(`/${location.search}` as '/'), page.state);
	}
	async function focusMenu() {
		await tick();
		document.querySelector<HTMLElement>('[data-patches]')?.focus();
	}
	function keep() {
		sharedId = '';
		save();
		stage.say(m.share_kept());
		focusMenu();
	}
	/** The shared patch that the person refused last, with their changes. */
	let refused = $state.raw<{ patch: Patch; hash: string } | null>(null);
	const canTakeBack = $derived(refused !== null && stage.message === m.share_refused());
	function refuse() {
		refused = { patch: $state.snapshot(editor.patch), hash: location.hash };
		change(store.open());
		stage.say(m.share_refused(), 10_000);
		focusMenu();
	}
	function takeBack() {
		if (!refused) return;
		const { patch, hash } = refused;
		refused = null;
		leave();
		stage.message = '';
		sharedId = patch.id;
		change(patch);
		// A reload must open the shared patch again.
		oldHash = '';
		replaceState(resolve(`/${location.search}${hash}` as '/'), page.state);
		focusMenu();
	}
	// The person kept the patch, or opened a different one.
	let wasShared = false;
	$effect(() => {
		if (wasShared && !isShared) untrack(clearAddress);
		wasShared = isShared;
	});
	$effect(() => {
		JSON.stringify(editor.patch);
		const timer = setTimeout(save, SAVE_DELAY);
		return () => clearTimeout(timer);
	});
	$effect(() => player.set(editor.graph));
	$effect(() => player.tempo(editor.patch.tempo));
	$effect(() => player.volume(editor.patch.volume));
	$effect(() => player.clock(running));

	function leave() {
		if (isShared || opening) return;
		save();
		store.saveSteps(editor.patch.id, editor.steps);
	}
	/**
	 * A browser can keep a page that the person leaves, and show it again. The sound engine stopped
	 * when the page went away, so the page starts again. It saved everything when it went away.
	 */
	function comeBack({ persisted }: PageTransitionEvent) {
		if (persisted) location.reload();
	}
	/** Another tab saved something. */
	function changed({ key }: StorageEvent) {
		const newer = store.changed(key, $state.snapshot(editor.patch));
		if (newer) editor.replace(newer);
	}

	function keydown(event: KeyboardEvent) {
		// The patch menu has its own keys.
		if ((event.target as Element).closest?.('dialog')) return;
		if (event.key === 'Escape') {
			if (stage.end || stage.carried) stage.cancel();
			else stage.close();
		}
		if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
		const key = event.key.toLowerCase();
		if (key !== 'z' && key !== 'y') return;
		event.preventDefault();
		if (key === 'y' || event.shiftKey) editor.redo();
		else editor.undo();
	}
</script>

<svelte:window
	onkeydown={keydown}
	onpagehide={leave}
	onhashchange={openShared}
	onpageshow={comeBack}
	onstorage={changed}
	onfocusin={(event) => (stage.typing = takesText(event.target))}
	onfocusout={() => (stage.typing = false)}
	onpointerdowncapture={() => (stage.byPointer = true)}
	onkeydowncapture={() => (stage.byPointer = false)}
/>

<div class="app">
	<header>
		<TopBar {stage} {store} {save} bind:running />
		{#if isShared}<SharedNote {keep} {refuse} />{/if}
	</header>
	<main class={{ open: openBox }}>
		<Canvas {stage} bind:view />
		{#if !covered}<Shelf {stage} {view} />{/if}
		{#if openBox && !small.current}<EditorLine id={openBox.id} />{/if}
		{#key openBox?.id}
			{#if openBox}<RecipePanel {stage} box={openBox} />{/if}
		{/key}
	</main>
	<div class="messages">
		<div class={{ shown: message }}>
			<p role="status">{message}</p>
			{#if message && !slow && (stage.canPutBack || canTakeBack)}
				<button type="button" onclick={() => (canTakeBack ? takeBack() : stage.putBack())}>
					<Undo size={20} aria-hidden="true" />{m.undo()}
				</button>
			{/if}
		</div>
		{#if !saved}<p class="shown" role="alert">{m.not_saved()}</p>{/if}
		{#if player.state === 'offline'}<p class="shown" role="alert">{m.sound_offline()}</p>{/if}
		{#if player.state === 'broken'}<p class="shown" role="alert">{m.no_sound()}</p>{/if}
	</div>
</div>

<style>
	.app {
		height: 100dvh;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: auto minmax(320px, 1fr);
	}
	main {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		min-height: 0;
		position: relative;
	}
	.open {
		grid-template-columns: minmax(0, 1fr) minmax(380px, 36%);
	}
	.messages {
		position: fixed;
		left: 50%;
		bottom: var(--space-6);
		width: max-content;
		max-width: calc(100vw - 16px);
		translate: -50%;
		z-index: 10;
		pointer-events: none;
	}
	.shown {
		margin: var(--space-3) 0 0;
		padding: var(--space-4) var(--space-5);
		background: var(--accent-soft);
		border-radius: var(--round-plate);
		outline: var(--stroke) solid var(--accent);
		box-shadow: var(--float);
		text-align: center;
	}
	div.shown {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--space-5);
	}
	.messages p[role='status'] {
		margin: 0;
	}
	.messages button {
		--face: var(--card);
		flex: none;
		pointer-events: auto;
	}
	.shown[role='alert'] {
		color: var(--on-strong);
		background: var(--bad);
		outline: var(--stroke) solid var(--card);
	}
	@media (max-width: 860px), (max-height: 500px) {
		.app {
			grid-template-rows: auto minmax(200px, 1fr);
		}
		/* Above the button for a new machine. */
		.messages {
			bottom: 78px;
		}
		/* The recipe covers the boxes. */
		.open {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	/* A phone on its side is wide enough for the message next to the button. */
	@media (max-height: 500px) {
		.messages {
			bottom: 14px;
		}
	}
</style>
