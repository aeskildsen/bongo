<!--
	The words for one line of a recipe. A click puts the word in the recipe. The picker does not take
	the focus from the keys of a keyboard, so a person can continue to play.
-->
<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import { m } from '#lib/paraglide/messages.js';
	import { findWord, WORDS, type Category } from '#lib/recipe/words.js';
	import { once } from './press.ts';
	import WordPicture from './WordPicture.svelte';

	interface Props {
		/** The category that shows first. */
		start: Category;
		/** The word of the line now. */
		word: string;
		choose: (word: string) => void;
		close: () => void;
	}
	let { start, word, choose, close }: Props = $props();

	const groups: [Category, () => string][] = [
		['make-notes', m.make_notes],
		['change-notes', m.change_notes],
		['make-sound', m.make_sound],
		['change-sound', m.change_sound]
	];
	const about = (name: string) => (m as unknown as Record<string, () => string>)[`short_${name}`]();
	const wordsOf = (category: Category) =>
		Object.keys(WORDS).filter((name) => WORDS[name].category === category);

	// svelte-ignore state_referenced_locally
	let shown = $state<Category>(findWord(word)?.category ?? start);

	function tabKeydown(event: KeyboardEvent & { currentTarget: HTMLElement }) {
		const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
		if (!step) return;
		const now = groups.findIndex(([category]) => category === shown);
		const next = (now + step + groups.length) % groups.length;
		shown = groups[next][0];
		event.currentTarget.querySelectorAll('button')[next].focus();
	}
	const keepFocus = (event: MouseEvent) => event.preventDefault();
</script>

<!-- The keys on the buttons in here do the same as a click. -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="picker" onmousedown={keepFocus}>
	<div class="top">
		<div role="tablist" tabindex="-1" aria-label={m.words()} onkeydown={tabKeydown}>
			{#each groups as [category, title] (category)}
				<button
					type="button"
					role="tab"
					id="tab-{category}"
					aria-selected={category === shown}
					aria-controls="word-list"
					tabindex={category === shown ? 0 : -1}
					class={category.split('-')[1]}
					onclick={() => (shown = category)}
				>
					{title()}
					<i></i>
				</button>
			{/each}
		</div>
		<button
			type="button"
			class="icon"
			aria-label={m.hide_words()}
			title={m.hide_words()}
			onclick={close}
		>
			<X aria-hidden="true" />
		</button>
	</div>
	<div id="word-list" role="tabpanel" class={shown.split('-')[1]} aria-labelledby="tab-{shown}">
		{#each wordsOf(shown) as name (name)}
			<button type="button" aria-pressed={name === word} onclick={once(() => choose(name))}>
				<span class="picture"><WordPicture word={name} size={26} /></span>
				<span class="text"><b lang="en">{name}</b> <small>{about(name)}</small></span>
			</button>
		{/each}
	</div>
</div>

<style>
	.picker {
		/* On a phone, the lanes and the dots go behind it. */
		position: relative;
		z-index: 3;
		display: grid;
		gap: 8px;
		padding: 10px;
		background: var(--paper);
	}
	.top {
		display: flex;
		gap: 4px;
	}
	.top .icon {
		background: none;
	}
	[role='tablist'] {
		flex: 1;
		min-width: 0;
		display: flex;
		gap: 4px;
	}
	[role='tab'] {
		flex: 1;
		flex-direction: column;
		gap: 3px;
		min-width: 0;
		padding: 0 4px;
		font-size: 14px;
		line-height: 1.1;
		background: var(--soft);
		border-color: var(--flow);
	}
	.sound {
		--flow: var(--sound);
		--soft: var(--sound-soft);
	}
	.notes {
		--flow: var(--notes);
		--soft: var(--notes-soft);
	}
	/* The sockets on the canvas have the same shapes, so the color is not the only difference. */
	i {
		width: 10px;
		height: 10px;
		background: var(--flow);
		border-radius: 50%;
	}
	.notes i {
		border-radius: 0;
	}
	[aria-selected='true'],
	[aria-selected='true']:hover:not(:disabled) {
		background: var(--flow);
		color: #fff;
	}
	[aria-selected='true'] i {
		background: #fff;
	}
	#word-list {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(136px, 1fr));
		gap: 6px;
	}
	#word-list button {
		justify-content: start;
		gap: 10px;
		min-width: 0;
		min-height: 52px;
		padding: 4px 8px;
		text-align: left;
		background: var(--card);
	}
	.picture {
		flex: none;
		display: flex;
		color: var(--flow);
	}
	.text {
		display: grid;
		min-width: 0;
		line-height: 1.15;
	}
	small {
		font-size: 13px;
		font-weight: 400;
		color: var(--quiet);
	}
	@media (hover: hover) {
		#word-list button:hover {
			background: var(--soft);
		}
	}
	#word-list [aria-pressed='true'],
	#word-list [aria-pressed='true']:hover {
		background: var(--soft);
		border-color: var(--flow);
	}
	[aria-pressed='true'] small {
		color: var(--ink);
	}
</style>
