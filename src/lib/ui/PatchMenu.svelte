<!-- All patches of this browser: make, open, rename and delete. Each change saves itself. -->
<script lang="ts">
	import Folder from '@lucide/svelte/icons/folder-open';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash from '@lucide/svelte/icons/trash';
	import Undo from '@lucide/svelte/icons/undo-2';
	import X from '@lucide/svelte/icons/x';
	import type { Snippet } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { FIRST_NAME, type Patch } from '#lib/patch/patch.js';
	import type { PatchName, PatchStore } from '#lib/patch/store.js';
	import LanguageMenu from './LanguageMenu.svelte';
	import { low } from './screen.ts';
	import type { Stage } from './stage.svelte.ts';

	interface Props {
		stage: Stage;
		store: PatchStore;
		save: () => void;
		/** Stops the clock and all sound. */
		stop: () => void;
		/** The link to the source code. */
		source: Snippet;
	}
	let { stage, store, save, stop, source }: Props = $props();

	const editor = $derived(stage.editor);
	const shown = (name: string) => name.trim() || FIRST_NAME;
	const isOpen = ({ id }: PatchName) => id === editor.patch.id;
	const nameOf = (patch: PatchName) => shown(isOpen(patch) ? editor.patch.name : patch.name);
	let dialog: HTMLDialogElement;
	let patches = $state.raw<PatchName[]>([]);
	let removed = $state.raw<Patch | null>(null);

	function show() {
		save();
		patches = store.list();
		removed = null;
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
	function remove({ id }: PatchName) {
		save();
		removed = store.load(id);
		if (id === editor.patch.id) {
			const next = store.list().find((patch) => patch.id !== id);
			change((next && store.load(next.id)) ?? store.fresh());
		}
		store.remove(id);
		patches = store.list();
	}
	/** The menu gives the focus back to its button, and the same key must not press that button. */
	function enter(event: KeyboardEvent) {
		if (event.key !== 'Enter') return;
		event.preventDefault();
		dialog.close();
	}
	function bringBack() {
		if (removed) store.putBack(removed);
		removed = null;
		patches = store.list();
	}
</script>

<button type="button" class="open" aria-haspopup="dialog" onclick={show}>
	<Folder size={20} aria-hidden="true" /><span class="wide">{shown(editor.patch.name)}</span>
</button>

<dialog bind:this={dialog} aria-labelledby="patches-title">
	<div class="title">
		<h2 id="patches-title">{m.patches()}</h2>
		<button type="button" onclick={() => dialog.close()}>
			<X size={20} aria-hidden="true" />{m.close()}
		</button>
	</div>
	<button type="button" class="new" onclick={() => open(store.fresh())}>
		<Plus size={20} aria-hidden="true" />{m.new_patch()}
	</button>
	<ul>
		{#each patches as patch (patch.id)}
			<li class={{ current: isOpen(patch) }}>
				{#if isOpen(patch)}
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
						onclick={() => open(store.load(patch.id))}
					>
						{nameOf(patch)}
					</button>
				{/if}
				<button
					type="button"
					class="icon"
					aria-label={m.remove_patch({ name: nameOf(patch) })}
					title={m.remove_patch({ name: nameOf(patch) })}
					onclick={() => remove(patch)}
				>
					<Trash aria-hidden="true" />
				</button>
			</li>
		{/each}
	</ul>
	<div role="status">
		{#if removed}
			{m.patch_removed({ name: shown(removed.name) })}
			<button
				type="button"
				aria-label={m.bring_back({ name: shown(removed.name) })}
				onclick={bringBack}
			>
				<Undo size={20} aria-hidden="true" />{m.undo()}
			</button>
		{/if}
	</div>
	{#if low.current}<div class="title more">{@render source()}<LanguageMenu {save} /></div>{/if}
</dialog>

<style>
	@media (max-width: 860px), (max-height: 500px) {
		.open {
			padding: 0 10px;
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
		padding: 16px;
		color: inherit;
		border: 3px solid var(--ink);
		border-radius: 14px;
	}
	dialog::backdrop {
		background: #23252f99;
	}
	.title,
	li,
	[role='status'] {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}
	h2 {
		margin: 0;
		font-size: 22px;
	}
	.new {
		width: 100%;
		margin: 14px 0 10px;
		border-style: dashed;
	}
	ul {
		display: grid;
		gap: 8px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.name,
	input {
		flex: 1;
		min-width: 0;
		min-height: var(--press);
		padding: 0 12px;
		justify-content: start;
		overflow-wrap: anywhere;
		text-align: left;
	}
	input {
		font: 700 16px system-ui;
		color: inherit;
		background: #fff3c4;
		border: 3px solid var(--ink);
		border-radius: 10px;
	}
	[role='status']:not(:empty) {
		margin-top: 12px;
	}
	.more {
		margin-top: 14px;
	}
	.more :global(a) {
		color: var(--sound);
	}
</style>
