<!--
	Makes a link to a copy of the open patch. It first shows the text that other people can read, and
	the sounds that do not go along.
-->
<script lang="ts">
	import Share from '@lucide/svelte/icons/share-2';
	import LinkIcon from '@lucide/svelte/icons/link';
	import X from '@lucide/svelte/icons/x';
	import { m } from '#lib/paraglide/messages.js';
	import { FIRST_NAME, type Patch } from '#lib/patch/patch.js';
	import { ownSounds, sharedPart, toHash, writtenTexts } from '#lib/patch/share.js';

	let { patch }: { patch: Patch } = $props();

	let dialog: HTMLDialogElement;
	let texts = $state.raw<string[]>([]);
	let sounds = $state.raw<string[]>([]);
	/** It is ready before the press on the button, because Safari copies only during a press. */
	let link = $state('');
	let result = $state<'' | 'copied' | 'by-hand' | 'failed'>('');

	async function show() {
		const part = sharedPart($state.snapshot(patch));
		texts = writtenTexts(part);
		sounds = ownSounds(patch);
		link = '';
		result = '';
		dialog.showModal();
		const hash = await toHash(part).catch(() => null);
		if (hash) link = location.origin + location.pathname + hash;
		else result = 'failed';
	}
	async function copy() {
		try {
			await navigator.clipboard.writeText(link);
			result = 'copied';
		} catch {
			// The browser does not let the page copy, so the person does it.
			result = 'by-hand';
		}
	}
</script>

<button type="button" aria-haspopup="dialog" onclick={show}>
	<Share size={20} aria-hidden="true" />{m.share()}
</button>

<dialog bind:this={dialog} aria-labelledby="share-title">
	<div class="title">
		<h2 id="share-title">{m.share_title({ name: patch.name.trim() || FIRST_NAME })}</h2>
		<button type="button" onclick={() => dialog.close()}>
			<X size={20} aria-hidden="true" />{m.close()}
		</button>
	</div>
	{#if texts.length}
		<p>{m.share_texts()}</p>
		<ul class="display" data-texts>
			{#each texts as text (text)}<li>{text}</li>{/each}
		</ul>
		<p>{m.share_private()}</p>
	{:else}
		<p>{m.share_all()}</p>
	{/if}
	{#if sounds.length}
		<p>{m.share_sounds()}</p>
		<ul class="display code" data-sounds>
			{#each sounds as sound (sound)}<li>{sound}</li>{/each}
		</ul>
	{/if}
	<button type="button" class="main" disabled={!link} onclick={copy}>
		<LinkIcon size={20} aria-hidden="true" />{m.share_copy()}
	</button>
	<p class="result" role="status">
		{#if result === 'copied'}{m.share_copied()}
		{:else if result === 'by-hand'}{m.share_by_hand()}
		{:else if result === 'failed'}{m.share_failed()}{/if}
	</p>
	{#if result === 'by-hand'}
		<input
			type="text"
			readonly
			value={link}
			aria-label={m.share_link()}
			onfocus={(event) => event.currentTarget.select()}
		/>
	{/if}
</dialog>

<style>
	dialog {
		width: min(460px, calc(100vw - 24px));
		max-height: 85dvh;
		padding: var(--space-5);
		font-size: var(--text);
		color: var(--ink);
		border: 0;
		border-radius: var(--round-plate);
		box-shadow: var(--float);
	}
	dialog::backdrop {
		background: var(--shade-strong);
	}
	.title {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
	}
	.title button {
		flex: none;
	}
	h2 {
		min-width: 0;
		margin: 0;
		font-size: var(--text-title);
		overflow-wrap: anywhere;
	}
	p {
		margin: var(--space-4) 0;
	}
	ul {
		display: grid;
		gap: var(--space-2);
		max-height: 30dvh;
		margin: 0;
		padding: var(--space-4);
		overflow-y: auto;
		overflow-wrap: anywhere;
		list-style: none;
	}
	.code {
		font-family: var(--font-code);
	}
	.main {
		width: 100%;
		margin-top: var(--space-5);
	}
	/* The place is always there, so that the button does not move. */
	.result {
		min-height: 1.4em;
		margin: var(--space-4) 0 0;
		text-align: center;
	}
	input {
		width: 100%;
		min-height: var(--press);
		margin-top: var(--space-3);
		padding: 0 var(--space-4);
		font: inherit;
		color: inherit;
		background: var(--well);
		border: 0;
		border-radius: var(--round-small);
	}
</style>
