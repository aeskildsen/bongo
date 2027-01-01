<script lang="ts">
	import Undo from '@lucide/svelte/icons/undo-2';
	import { untrack } from 'svelte';
	import { pushState } from '$app/navigation';
	import { page } from '$app/state';
	import { sourceURL } from '#lib/build-info.js';
	import { m } from '#lib/paraglide/messages.js';
	import { Editor } from '#lib/patch/editor.svelte.js';
	import { PatchStore } from '#lib/patch/store.js';
	import { Player } from '#lib/sound/player.svelte.js';
	import Canvas from '#lib/ui/Canvas.svelte';
	import EditorLine from '#lib/ui/EditorLine.svelte';
	import { takesText } from '#lib/ui/keys.js';
	import LetterSetting from '#lib/ui/LetterSetting.svelte';
	import { own } from '#lib/ui/own.svelte.js';
	import RecipePanel from '#lib/ui/RecipePanel.svelte';
	import LanguageMenu from '#lib/ui/LanguageMenu.svelte';
	import { low, narrow, small, touch } from '#lib/ui/screen.js';
	import Shelf from '#lib/ui/Shelf.svelte';
	import { Stage } from '#lib/ui/stage.svelte.js';
	import TopBar from '#lib/ui/TopBar.svelte';

	const SAVE_DELAY = 150;
	const build = __BONGO_BUILD__;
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
			if (open && !page.state.recipe) pushState('', { recipe: true });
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
			if (leaving && stage.opened) pushState('', { recipe: true });
			else if (stage.opened) stage.close();
			leaving = false;
		});
	});
	player.preload();

	const openBox = $derived(stage.opened === null ? undefined : editor.box(stage.opened));

	/** On a small screen, an open recipe takes all the place below the top bar. */
	const covered = $derived(small.current && openBox !== undefined);

	const save = () => (saved = store.save($state.snapshot(editor.patch)));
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
	onpageshow={comeBack}
	onstorage={changed}
	onfocusin={(event) => (stage.typing = takesText(event.target))}
	onfocusout={() => (stage.typing = false)}
	onpointerdowncapture={() => (stage.byPointer = true)}
	onkeydowncapture={() => (stage.byPointer = false)}
/>

<div class="app">
	<header>
		<TopBar {stage} {store} {save} {source} bind:running />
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
			{#if message && !slow && stage.canPutBack}
				<button type="button" onclick={() => stage.putBack()}>
					<Undo size={20} aria-hidden="true" />{m.undo()}
				</button>
			{/if}
		</div>
		{#if !saved}<p class="shown" role="alert">{m.not_saved()}</p>{/if}
		{#if player.state === 'offline'}<p class="shown" role="alert">{m.sound_offline()}</p>{/if}
		{#if player.state === 'broken'}<p class="shown" role="alert">{m.no_sound()}</p>{/if}
	</div>
	{#if !covered && !low.current}
		<footer>
			{@render source()}
			{#if !touch.current}<LetterSetting />{/if}
			{#if small.current}<LanguageMenu {save} />{/if}
		</footer>
	{/if}
</div>

{#snippet source()}
	<span>
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- not a page of this site -->
		<a href={sourceURL(build)}>{m.source_code()}</a>
		{build.version}
		{build.commit?.slice(0, 7)}
	</span>
{/snippet}

<style>
	.app {
		height: 100dvh;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: auto minmax(320px, 1fr) auto;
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
		bottom: 48px;
		width: max-content;
		max-width: calc(100vw - 16px);
		translate: -50%;
		z-index: 10;
		pointer-events: none;
	}
	.shown {
		margin: var(--space-3) 0 0;
		padding: var(--space-4) var(--space-5);
		color: var(--on-strong);
		background: var(--ink);
		border-radius: var(--round-plate);
		/* The display of the speaker is also dark. */
		outline: var(--stroke) solid var(--card);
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
		background: var(--bad);
	}
	footer {
		display: flex;
		align-items: center;
		gap: var(--space-2) var(--space-6);
		min-height: 52px;
		padding: var(--space-2) var(--space-4);
		/* The button for a new machine is at the left. */
		padding-left: calc(200px + var(--space-1));
		font-size: var(--text-small);
		color: var(--quiet);
		background: var(--card);
	}
	a {
		color: var(--sound);
	}
	@media (max-width: 860px), (max-height: 500px) {
		.app {
			grid-template-rows: auto minmax(200px, 1fr) auto;
		}
		/* Above the button for a new machine. */
		.messages {
			bottom: 124px;
		}
		/* The recipe covers the boxes. */
		.open {
			grid-template-columns: minmax(0, 1fr);
		}
		footer {
			min-height: 0;
			padding: var(--space-1) var(--space-3);
		}
	}
	/* A phone on its side has no bar at the bottom, and the button is at the right. */
	@media (max-height: 500px) {
		.messages {
			bottom: 14px;
		}
	}
</style>
