<!--
	The words for one line of a recipe. A click puts the word in the recipe. The picker does not take
	the focus from the keys of a keyboard, so a person can continue to play.
-->
<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import { m } from '#lib/paraglide/messages.js';
	import { findWord, WORDS, type Category, type Flow } from '#lib/recipe/words.js';
	import { once } from './press.ts';
	import IconButton from './IconButton.svelte';
	import Socket from './Socket.svelte';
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
	const flowOf = (category: Category) => category.split('-')[1] as Flow;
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
<div class="picker display" onmousedown={keepFocus}>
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
					class={['flat', flowOf(category)]}
					onclick={() => (shown = category)}
				>
					{title()}
					<Socket flow={flowOf(category)} size={10} />
				</button>
			{/each}
		</div>
		<IconButton icon={X} label={m.hide_words()} class="flat" onclick={close} />
	</div>
	<div id="word-list" role="tabpanel" class={flowOf(shown)} aria-labelledby="tab-{shown}">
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
		gap: var(--space-3);
		padding: var(--space-3);
	}
	.top {
		display: flex;
		gap: var(--space-2);
	}
	[role='tablist'] {
		flex: 1;
		min-width: 0;
		display: flex;
		gap: var(--space-2);
	}
	.sound {
		--flow: var(--sound);
		--soft: var(--sound-soft);
	}
	.notes {
		--flow: var(--notes);
		--soft: var(--notes-soft);
	}
	[role='tab'] {
		--face: var(--soft);
		--face-hover: var(--card);
		flex: 1;
		flex-direction: column;
		gap: var(--space-2);
		min-width: 0;
		padding: 0 var(--space-1);
		font-size: var(--text-small);
		line-height: 1.1;
		border-color: var(--flow);
	}
	[role='tab'][aria-selected='true'] {
		--face: var(--flow);
		--face-hover: var(--flow);
		color: var(--on-strong);
	}
	#word-list {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(136px, 1fr));
		gap: var(--space-3);
	}
	#word-list button {
		--face: var(--card);
		--face-hover: var(--soft);
		justify-content: start;
		min-width: 0;
		min-height: 52px;
		padding: var(--space-2) var(--space-3);
		text-align: left;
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
	b {
		font-weight: 700;
	}
	small {
		font-size: var(--text-small);
		font-weight: 400;
	}
	#word-list [aria-pressed='true'] {
		--face: var(--soft);
		border-color: var(--flow);
	}
</style>
