<!--
	The sounds that a person added, and the buttons that add one: from a file, or with the microphone.
	The microphone is open only while its button is yellow.
-->
<script lang="ts">
	import FileAudio from '@lucide/svelte/icons/file-headphone';
	import Mic from '@lucide/svelte/icons/mic';
	import Square from '@lucide/svelte/icons/square';
	import Trash from '@lucide/svelte/icons/trash';
	import { onDestroy, tick } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { LONGEST, record } from '#lib/sound/microphone.js';
	import { prepare } from '#lib/sound/sounds.js';
	import IconButton from './IconButton.svelte';
	import { own, soundLabel, titleOfFile } from './own.svelte.ts';
	import { settings } from './settings.svelte.ts';
	import type { Stage } from './stage.svelte.ts';

	interface Props {
		stage: Stage;
		chosen: string;
		choose: (name: string) => void;
	}
	let { stage, chosen, choose }: Props = $props();

	const sounds = $derived(own.names.map((name) => ({ name, label: soundLabel(name) })));
	/** The longest sound from a file, in seconds. */
	const LONGEST_FILE = 30;
	/** A larger file can use all the memory of a phone. */
	const MOST_BYTES = 20_000_000;
	let input: HTMLInputElement;

	/** Saves a sound, chooses it and plays it. */
	async function keep(kind: 'own' | 'file', title: string, bytes: ArrayBuffer, longest: number) {
		const sound = await prepare(bytes, longest);
		if (!sound) return stage.say(m.recording_empty());
		const name = await own.add(kind, title, sound.wav).catch(() => null);
		if (!name) return stage.say(m.not_saved());
		if (!gone) choose(name);
		if (sound.cut) stage.say(m.file_cut({ seconds: longest }));
	}
	async function openFile() {
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		if (file.size > MOST_BYTES) return stage.say(m.file_large());
		phase = 'saves';
		try {
			await keep('file', titleOfFile(file.name), await file.arrayBuffer(), LONGEST_FILE);
		} catch {
			stage.say(m.file_wrong());
		} finally {
			phase = 'ready';
		}
	}

	let phase = $state<'ready' | 'asks' | 'listens' | 'saves'>('ready');
	let left = $state(LONGEST);
	/** The recording that a person perhaps wants to delete. */
	let doubt = $state<string | null>(null);
	let list: HTMLElement;
	let stop: AbortController | null = null;
	let gone = false;

	async function start() {
		stop = new AbortController();
		phase = 'asks';
		stage.player.hush(true);
		let listened = false;
		let clock: ReturnType<typeof setInterval> | undefined;
		try {
			const bytes = await record(stop.signal, () => {
				phase = 'listens';
				listened = true;
				left = LONGEST;
				clock = setInterval(() => (left = Math.max(1, left - 1)), 1000);
			});
			stage.player.hush(false);
			// The person closed the recipe, or stopped before the microphone was open.
			if (gone || !listened) return;
			phase = 'saves';
			if (!bytes) return stage.say(m.recording_empty());
			// The recorder can be a little late, and that is not a sound that was cut.
			await keep('own', '', bytes, LONGEST + 1);
		} catch (error) {
			const { name } = error as Error;
			stage.say(
				name === 'NotAllowedError' ? m.microphone_blocked() : m.microphone_missing(),
				10_000
			);
		} finally {
			clearInterval(clock);
			stage.player.hush(false);
			phase = 'ready';
		}
	}
	function press() {
		if (phase === 'ready') start();
		else stop?.abort();
	}
	onDestroy(() => {
		gone = true;
		stop?.abort();
	});

	const focus = async (selector: string) => {
		await tick();
		list.querySelector<HTMLElement>(selector)?.focus();
	};
	function ask(name: string | null) {
		const before = doubt;
		doubt = name;
		focus(name ? '[data-keep]' : `[data-delete="${before}"]`);
	}
	async function remove(name: string) {
		doubt = null;
		try {
			await own.remove(name);
		} catch {
			return stage.say(m.not_saved());
		}
		await stage.player.forget(name);
		focus('button');
	}
</script>

<!-- A recording must not continue behind a different tab. -->
<svelte:document onvisibilitychange={() => document.hidden && stop?.abort()} />

<div class="own" bind:this={list}>
	{#if settings.recording}
		<button
			type="button"
			class={['record', { listens: phase === 'listens' }]}
			disabled={phase === 'saves'}
			onclick={press}
		>
			{#if phase === 'listens'}
				<Square size={20} aria-hidden="true" />{m.recording_stop({ seconds: left })}
			{:else}
				<Mic size={20} aria-hidden="true" />{phase === 'asks' ? m.recording_wait() : m.record()}
			{/if}
		</button>
	{/if}
	<button
		type="button"
		disabled={phase !== 'ready'}
		onclick={() => {
			input.click();
		}}
	>
		<FileAudio size={20} aria-hidden="true" />{m.open_file()}
	</button>
	<input bind:this={input} type="file" accept="audio/*" hidden onchange={openFile} />
	<p>{m.recording_stays()}</p>
	<ul>
		{#each sounds as { name, label } (name)}
			<li>
				{#if doubt === name}
					<span>{m.recording_delete_ask({ name: label })}</span>
					<button type="button" onclick={() => remove(name)}>{m.recording_delete()}</button>
					<button type="button" data-keep onclick={() => ask(null)}>{m.recording_keep()}</button>
				{:else}
					<button
						type="button"
						class={['sound', { chosen: name === chosen }]}
						aria-pressed={name === chosen}
						onclick={() => choose(name)}
					>
						{label}
					</button>
					<IconButton
						icon={Trash}
						label={m.remove_box({ name: label })}
						class="flat"
						data-delete={name}
						onclick={() => ask(name)}
					/>
				{/if}
			</li>
		{/each}
	</ul>
</div>

<style>
	.own,
	ul {
		display: grid;
		gap: var(--space-2);
	}
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-2);
	}
	li span {
		flex: 1 1 100%;
	}
	.sound {
		flex: 1;
	}
	p {
		margin: 0;
		font-size: var(--text-small);
	}
	/* Yellow says that it listens now. */
	.listens {
		--face: var(--active);
		--face-hover: var(--active);
	}
</style>
