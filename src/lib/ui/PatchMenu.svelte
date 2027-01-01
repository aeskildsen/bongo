<!--
	All patches of this browser: make, open, rename and delete. Each change saves itself. The settings
	are at the bottom, so that they take no place from the canvas.
-->
<script lang="ts">
	import Folder from '@lucide/svelte/icons/folder-open';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash from '@lucide/svelte/icons/trash';
	import Undo from '@lucide/svelte/icons/undo-2';
	import X from '@lucide/svelte/icons/x';
	import { m } from '#lib/paraglide/messages.js';
	import { FIRST_NAME, type Patch } from '#lib/patch/patch.js';
	import type { PatchName, PatchStore } from '#lib/patch/store.js';
	import IconButton from './IconButton.svelte';
	import LetterSetting from './LetterSetting.svelte';
	import LanguageMenu from './LanguageMenu.svelte';
	import { once } from './press.ts';
	import { small, touch } from './screen.ts';
	import ShareMenu from './ShareMenu.svelte';
	import type { Stage } from './stage.svelte.ts';

	interface Props {
		stage: Stage;
		store: PatchStore;
		save: () => void;
		/** Stops the clock and all sound. */
		stop: () => void;
	}
	let { stage, store, save, stop }: Props = $props();

	const editor = $derived(stage.editor);
	const shown = (name: string) => name.trim() || FIRST_NAME;
	const isOpen = ({ id }: PatchName) => id === editor.patch.id;
	const nameOf = (patch: PatchName) => shown(isOpen(patch) ? editor.patch.name : patch.name);
	let dialog: HTMLDialogElement;
	let patches = $state.raw<PatchName[]>([]);
	/** The patches that went to the bin before the menu opened. */
	let bin = $state.raw<PatchName[]>([]);
	/** The patches that went to the bin now. Their rows stay in place. */
	let removed = $state.raw<string[]>([]);
	let news = $state('');

	function show() {
		save();
		patches = store.list();
		bin = store.bin();
		removed = [];
		news = '';
		dialog.showModal();
	}
	function change(patch: Patch) {
		save();
		stop();
		stage.cancel();
		stage.opened = null;
		editor.open(patch);
		save();
	}
	function open(patch: Patch | null) {
		if (patch) change(patch);
		dialog.close();
	}
	/** The row stays, so that the next patch does not come under the pointer. */
	function remove(patch: PatchName) {
		const { id } = patch;
		const name = nameOf(patch);
		save();
		if (id === editor.patch.id) {
			const next = store.list().find((other) => other.id !== id && !other.damaged);
			change((next && store.start(next.id)) ?? store.fresh());
		}
		store.remove({ id, name });
		removed = [...removed, id];
		const known = new Set(patches.map((other) => other.id));
		patches = [
			...patches.map((other) => (other.id === id ? { ...other, name } : other)),
			...store.list().filter((other) => !known.has(other.id))
		];
		news = m.patch_removed({ name });
	}
	/** The menu gives the focus back to its button, and the same key must not press that button. */
	function enter(event: KeyboardEvent) {
		if (event.key !== 'Enter') return;
		event.preventDefault();
		dialog.close();
	}
	function bringBack({ id }: PatchName) {
		store.putBack(id);
		removed = removed.filter((other) => other !== id);
		if (bin.some((other) => other.id === id)) {
			bin = bin.filter((other) => other.id !== id);
			patches = [...patches, ...store.list().filter((other) => other.id === id)];
		}
		news = '';
	}
</script>

<button type="button" class="open" data-patches aria-haspopup="dialog" onclick={show}>
	<Folder size={20} aria-hidden="true" /><span class="wide">{shown(editor.patch.name)}</span>
</button>

<dialog bind:this={dialog} aria-labelledby="patches-title">
	<div class="title">
		<h2 id="patches-title">{m.patches()}</h2>
		<button type="button" onclick={() => dialog.close()}>
			<X size={20} aria-hidden="true" />{m.close()}
		</button>
	</div>
	<div class="tools">
		<button type="button" onclick={() => open(store.fresh())}>
			<Plus size={20} aria-hidden="true" />{m.new_patch()}
		</button>
		{#if small.current}<ShareMenu patch={editor.patch} />{/if}
	</div>
	<ul>
		{#each patches as patch (patch.id)}
			<li class={{ current: isOpen(patch) }}>
				{#if removed.includes(patch.id)}
					{@render deleted(patch)}
				{:else if patch.damaged}
					<span class="gone">{m.patch_damaged({ name: nameOf(patch) })}</span>
				{:else if isOpen(patch)}
					<input
						type="text"
						value={editor.patch.name}
						maxlength="40"
						aria-label={m.patch_name()}
						aria-current="true"
						spellcheck="false"
						autocomplete="off"
						oninput={(event) => {
							const text = event.currentTarget.value;
							editor.change('patch-name', (open) => (open.name = text));
						}}
						onkeydown={enter}
					/>
				{:else}
					<button
						type="button"
						class="name"
						aria-label={m.open_patch({ name: nameOf(patch) })}
						onclick={() => open(store.start(patch.id))}
					>
						{nameOf(patch)}
					</button>
				{/if}
				{#if !removed.includes(patch.id)}
					<IconButton
						icon={Trash}
						label={m.remove_patch({ name: nameOf(patch) })}
						onclick={once(() => remove(patch))}
					/>
				{/if}
			</li>
		{/each}
	</ul>
	{#if bin.length}
		<h3>{m.bin()}</h3>
		<ul>
			{#each bin as patch (patch.id)}<li>{@render deleted(patch)}</li>{/each}
		</ul>
	{/if}
	<p class="hidden" role="status">{news}</p>
	<div class="more">
		{#if !touch.current}<LetterSetting />{/if}
		{#if small.current}<LanguageMenu {save} />{/if}
	</div>
</dialog>

{#snippet deleted(patch: PatchName)}
	<span class="gone">{m.patch_removed({ name: shown(patch.name) })}</span>
	<button
		type="button"
		aria-label={m.bring_back({ name: shown(patch.name) })}
		onclick={once(() => bringBack(patch))}
	>
		<Undo size={20} aria-hidden="true" />{m.undo()}
	</button>
{/snippet}

<style>
	@media (max-width: 860px), (max-height: 500px) {
		.open {
			padding: 0 var(--space-3);
		}
	}
	.open span {
		max-width: 16ch;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	dialog {
		width: min(460px, calc(100vw - 24px));
		max-height: 85dvh;
		padding: var(--space-5);
		color: inherit;
		border: 0;
		border-radius: var(--round-plate);
		box-shadow: var(--float);
	}
	dialog::backdrop {
		background: var(--shade-strong);
	}
	.title,
	li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
	}
	h2 {
		margin: 0;
		font-size: var(--text-title);
	}
	.tools {
		display: flex;
		gap: var(--space-3);
		margin: var(--space-4) 0;
	}
	.tools > :global(button) {
		flex: 1;
	}
	ul {
		display: grid;
		gap: var(--space-3);
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.name,
	input {
		flex: 1;
		min-width: 0;
		min-height: var(--press);
		padding: 0 var(--space-4);
		justify-content: start;
		overflow-wrap: anywhere;
		text-align: left;
	}
	/* The name of the open patch. A line below it says that you can write here. */
	input {
		font: 700 var(--text) var(--font);
		color: inherit;
		background: var(--well);
		border: 0;
		border-bottom: var(--stroke) solid var(--line);
		border-radius: var(--round-small) var(--round-small) 0 0;
	}
	.gone {
		padding: 0 var(--space-4);
		color: var(--quiet);
		overflow-wrap: anywhere;
	}
	h3 {
		margin: var(--space-5) 0 var(--space-3);
		font-size: var(--text);
	}
	.more {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-4);
		margin-top: var(--space-6);
		font-size: var(--text-small);
		color: var(--quiet);
	}
</style>
