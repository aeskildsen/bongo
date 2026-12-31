<!-- The inside of a box: its recipe, one word on each line. -->
<script lang="ts">
	import { boxName, kindName } from '#lib/patch/names.js';
	import Pointer from '@lucide/svelte/icons/pointer';
	import Plus from '@lucide/svelte/icons/plus';
	import X from '@lucide/svelte/icons/x';
	import { onMount, tick } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import type { Box } from '#lib/patch/patch.js';
	import { parseLine } from '#lib/recipe/line.js';
	import { findWord, WORDS, type Category } from '#lib/recipe/words.js';
	import { lanesOf } from '#lib/recipe/lanes.js';
	import { inputOf, outputOf } from '#lib/recipe/recipe.js';
	import FlowDots from './FlowDots.svelte';
	import LineRow from './LineRow.svelte';
	import { small, touch } from './screen.ts';
	import type { Stage } from './stage.svelte.ts';

	let { stage, box }: { stage: Stage; box: Box } = $props();

	const editor = $derived(stage.editor);
	const recipe = $derived(editor.graph.recipes.get(box.id));
	const lanes = $derived(recipe ? lanesOf(box, recipe) : []);
	const groups: [Category, () => string][] = [
		['make-notes', m.make_notes],
		['change-notes', m.change_notes],
		['make-sound', m.make_sound],
		['change-sound', m.change_sound]
	];
	const wordsOf = (category: Category) =>
		Object.keys(WORDS).filter((word) => WORDS[word].category === category);

	const helpFor = (word: string) =>
		(m as unknown as Record<string, () => string>)[`word_${word}`]();
	const wordAt = (id: string | null) =>
		parseLine(box.lines.find((line) => line.id === id)?.text ?? '').word;

	/** At the start, show the words that a person most likely needs next. */
	// svelte-ignore state_referenced_locally
	let shownCategory = $state<Category>(
		{ sound: 'change-sound', notes: 'change-notes', none: 'make-sound' }[
			stage.editor.gives(box.id) ?? 'none'
		] as Category
	);
	function tabKeydown(event: KeyboardEvent & { currentTarget: HTMLElement }) {
		const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
		if (!step) return;
		const now = groups.findIndex(([category]) => category === shownCategory);
		const next = (now + step + groups.length) % groups.length;
		shownCategory = groups[next][0];
		event.currentTarget.querySelectorAll('button')[next].focus();
	}

	let drop = $state<{ from: number; to: number } | null>(null);
	let panel: HTMLElement;
	/** A word from the list goes below the line where the text cursor was. */
	let lastLine = $state<string | null>(null);
	const help = $derived(findWord(wordAt(lastLine)) ? helpFor(wordAt(lastLine)) : '');

	async function focusLine(id: string) {
		await tick();
		const input = panel.querySelector<HTMLInputElement>(`[data-line="${id}"]`);
		input?.focus();
		input?.setSelectionRange(input.value.length, input.value.length);
	}
	/** With a finger, the text cursor stays away, because its keyboard hides the recipe. */
	async function showLine(id: string) {
		lastLine = id;
		await tick();
		panel.querySelector(`[data-line="${id}"]`)?.scrollIntoView({ block: 'nearest' });
	}
	function addWord(word: string) {
		const at = box.lines.findIndex(({ id }) => id === lastLine);
		const place = at < 0 ? box.lines.length : box.lines[at].text.trim() ? at + 1 : at;
		const { id } = editor.addLines(box, place, [WORDS[word].example]);
		if (touch.current) showLine(id);
		else focusLine(id);
	}

	onMount(() => {
		if (touch.current) panel.querySelector<HTMLElement>('[aria-selected=true]')?.focus();
		else focusLine(box.lines[0]?.id);
	});
</script>

<section bind:this={panel} aria-label={m.recipe()}>
	<header>
		<input
			type="text"
			value={box.name}
			placeholder={kindName(box.kind)}
			maxlength="24"
			aria-label={m.box_name()}
			spellcheck="false"
			oninput={(event) => {
				const name = event.currentTarget.value;
				editor.change(`name:${box.id}`, () => (box.name = name));
			}}
		/>
		<!-- The recipe hides the box here, but a change must still be easy to hear. -->
		{#if small.current && recipe?.takes.includes('notes')}
			<button
				type="button"
				class="icon"
				aria-label={m.poke({ name: boxName(box) })}
				title={m.poke({ name: boxName(box) })}
				onclick={() => stage.player.poke(inputOf(box.id, 'notes'))}
			>
				<Pointer aria-hidden="true" />
			</button>
		{/if}
		<button type="button" onclick={() => stage.close()}>
			<X size={20} aria-hidden="true" />{m.close()}
		</button>
	</header>
	<div class="words" role="group" aria-label={m.words()}>
		<div role="tablist" tabindex="-1" onkeydown={tabKeydown}>
			{#each groups as [category, title] (category)}
				<button
					type="button"
					role="tab"
					id="tab-{category}"
					aria-selected={category === shownCategory}
					aria-controls="word-list"
					tabindex={category === shownCategory ? 0 : -1}
					class={category.split('-')[1]}
					onclick={() => (shownCategory = category)}
				>
					{title()}
					<i></i>
				</button>
			{/each}
		</div>
		<div
			id="word-list"
			role="tabpanel"
			class={shownCategory.split('-')[1]}
			aria-labelledby="tab-{shownCategory}"
		>
			{#each wordsOf(shownCategory) as word (word)}
				<button type="button" lang="en" title={helpFor(word)} onclick={() => addWord(word)}>
					{word}
				</button>
			{/each}
		</div>
	</div>
	<div class="recipe">
		<div class="inside">
			<FlowDots player={stage.player} links={recipe?.links ?? []} />
			{#if recipe?.takes.length}
				<div class="end in">
					{#each recipe.takes as flow (flow)}
						<i class={['socket', flow]} data-node={inputOf(box.id, flow)}></i>
						<i class={['lane', flow]}></i>
					{/each}
					<p>
						{recipe.takes
							.map((flow) => (flow === 'notes' ? m.notes_in() : m.sound_in()))
							.join(', ')}
					</p>
				</div>
			{/if}
			<ol
				onfocusin={(event) => (lastLine = (event.target as HTMLElement).dataset.line ?? lastLine)}
			>
				{#each box.lines as line, index (line.id)}
					<LineRow
						{stage}
						{box}
						{line}
						number={index + 1}
						hint={recipe?.hints.get(line.id)}
						lanes={lanes[index]}
						{focusLine}
						bind:drop
					/>
				{/each}
			</ol>
			<div class="add">
				{#if recipe?.gives}<i class={recipe.gives}></i>{/if}
				<button
					type="button"
					onclick={() => focusLine(editor.addLines(box, box.lines.length, ['']).id)}
				>
					<Plus size={20} aria-hidden="true" />{m.add_line()}
				</button>
			</div>
			{#if recipe?.gives}
				<div class="end out">
					<p>{recipe.gives === 'notes' ? m.notes_out() : m.sound_out()}</p>
					<i class={['lane', recipe.gives]}></i>
					<i class={['socket', recipe.gives]} data-node={outputOf(box.id)}></i>
				</div>
			{/if}
		</div>
	</div>
	<!-- The help is always at the same place, so that nothing moves when the cursor goes to a different line. -->
	<p class="help">
		{#if help}<b lang="en">{wordAt(lastLine)}</b> {help}{/if}
	</p>
</section>

<style>
	section {
		display: flex;
		flex-direction: column;
		min-height: 0;
		margin: 10px 10px 10px 0;
		overflow: hidden;
		background: var(--card);
		border: 3px solid var(--ink);
		border-radius: 16px;
		box-shadow: 0 4px 14px #23252f33;
	}
	header {
		display: flex;
		gap: 10px;
		padding: 10px 14px;
		margin-bottom: 10px;
		background: var(--active);
		border-bottom: 3px solid var(--ink);
	}
	header input {
		flex: 1;
		min-width: 0;
		padding: 0 8px;
		font: 700 20px system-ui;
		color: inherit;
		background: none;
		border: 0;
		border-bottom: 2px solid var(--ink);
	}
	header input::placeholder {
		color: inherit;
		opacity: 1;
	}
	.words {
		padding: 0 14px;
	}
	[role='tablist'] {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}
	[role='tab'] {
		flex: 1;
		flex-direction: column;
		gap: 3px;
		padding: 0 6px;
		font-size: 15px;
		line-height: 1.1;
		background: var(--soft);
		border-color: var(--flow);
		border-bottom: 0;
		border-radius: 10px 10px 0 0;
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
		border-radius: 2px;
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
		display: flex;
		flex-wrap: wrap;
		align-content: start;
		gap: 5px;
		min-height: 86px;
		padding: 8px;
		background: var(--soft);
		border-top: 4px solid var(--flow);
		border-radius: 0 0 10px 10px;
	}
	#word-list button {
		min-height: 32px;
		min-width: 32px;
		padding: 0 9px;
		font:
			15px ui-monospace,
			monospace;
		border: 1.5px solid var(--flow);
		border-radius: 8px;
	}
	.help {
		min-height: 46px;
		margin: 0;
		padding: 10px 14px;
		border-top: 2px solid var(--line);
	}
	.recipe {
		flex: 1;
		min-height: 0;
		overflow: auto;
		padding: 8px 14px 24px;
	}
	ol {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	/* The box from the inside, with the same sockets on its edge as on the canvas. */
	.inside {
		--lane-notes: 67px;
		--lane-sound: 87px;
		position: relative;
		margin: 14px 0;
		padding-right: 6px;
		border: 3px solid var(--ink);
		border-radius: 14px;
	}
	.end {
		position: relative;
		min-height: 40px;
	}
	.end p {
		margin: 0;
		padding: 10px 0 0 108px;
		font-weight: 600;
	}
	.out p {
		padding: 6px 0 10px 108px;
	}
	.end i {
		position: absolute;
		left: var(--lane-sound);
		background: var(--flow);
	}
	.end .notes {
		left: var(--lane-notes);
	}
	.end .lane {
		top: 0;
		bottom: 0;
		width: 5px;
		height: auto;
		margin-left: -2.5px;
		border-radius: 0;
	}
	.end .socket {
		z-index: 1;
		top: -13px;
		width: 22px;
		height: 22px;
		margin-left: -11px;
		border: 3px solid var(--card);
		outline: 2px solid var(--ink);
	}
	.end .notes.socket {
		border-radius: 3px;
	}
	.out .socket {
		top: auto;
		bottom: -13px;
	}
	.add {
		position: relative;
		padding: 4px 0 6px 98px;
	}
	/* What the box gives goes past the button. */
	.add i {
		position: absolute;
		top: 0;
		bottom: 0;
		left: var(--lane-sound);
		width: 5px;
		height: auto;
		margin-left: -2.5px;
		border-radius: 0;
	}
	.add i.notes {
		left: var(--lane-notes);
	}
	@media (max-width: 860px), (max-height: 500px) {
		section {
			position: absolute;
			inset: 0;
			z-index: 5;
			margin: 0;
			border: 0;
			border-radius: 0;
		}
		header,
		.help {
			padding: 6px 10px;
		}
		.help {
			min-height: 36px;
		}
		.words {
			padding: 0 8px;
		}
		#word-list {
			flex-wrap: nowrap;
			min-height: 0;
			overflow-x: auto;
			overscroll-behavior-x: contain;
		}
		#word-list button {
			flex: none;
			min-height: var(--press);
		}
		.recipe {
			padding: 4px 8px 16px;
		}
	}
</style>
