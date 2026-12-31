<!--
	The sounds that a person recorded, and the button that records a new one. The microphone is open
	only while the button is yellow.
-->
<script lang="ts">
	import Mic from '@lucide/svelte/icons/mic';
	import Square from '@lucide/svelte/icons/square';
	import Trash from '@lucide/svelte/icons/trash';
	import { onDestroy, tick } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { LONGEST, record } from '#lib/sound/microphone.js';
	import IconButton from './IconButton.svelte';
	import { own, soundLabel } from './own.svelte.ts';
	import { settings } from './settings.svelte.ts';
	import type { Stage } from './stage.svelte.ts';

	interface Props {
		stage: Stage;
		chosen: string;
		choose: (name: string) => void;
	}
	let { stage, chosen, choose }: Props = $props();

	const sounds = $derived(own.names.map((name) => ({ name, label: soundLabel(name) })));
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
			const wav = await record(stop.signal, () => {
				phase = 'listens';
				listened = true;
				left = LONGEST;
				clock = setInterval(() => (left = Math.max(1, left - 1)), 1000);
			});
			stage.player.hush(false);
			// The person closed the recipe, or stopped before the microphone was open.
			if (gone || !listened) return;
			phase = 'saves';
			if (!wav) return stage.say(m.recording_empty());
			const name = await own.add(wav).catch(() => null);
			if (!name) stage.say(m.not_saved());
			else if (!gone) choose(name);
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
		<p>{m.recording_stays()}</p>
	{/if}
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
