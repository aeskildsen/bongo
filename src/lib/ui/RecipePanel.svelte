<!-- The inside of a box: its recipe, one word on each line. -->
<script lang="ts">
	import { boxName, kindName } from '#lib/patch/names.js';
	import Palette from '@lucide/svelte/icons/palette';
	import Pointer from '@lucide/svelte/icons/pointer';
	import Plus from '@lucide/svelte/icons/plus';
	import X from '@lucide/svelte/icons/x';
	import { onMount, tick } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import type { Box } from '#lib/patch/patch.js';
	import { parseLine } from '#lib/recipe/line.js';
	import { findWord, WORDS, type Category } from '#lib/recipe/words.js';
	import { dataLanes, linksOf } from '#lib/recipe/lanes.js';
	import { inputOf, outputOf } from '#lib/recipe/recipe.js';
	import ColorPicker from './ColorPicker.svelte';
	import { iconOf } from './faces.ts';
	import FlowDots from './FlowDots.svelte';
	import SoundLanes from './SoundLanes.svelte';
	import LineRow from './LineRow.svelte';
	import { small, touch } from './screen.ts';
	import type { Stage } from './stage.svelte.ts';

	let { stage, box }: { stage: Stage; box: Box } = $props();

	const editor = $derived(stage.editor);
	const recipe = $derived(editor.graph.recipes.get(box.id));
	const Picture = $derived(iconOf(box.lines.map(({ text }) => text)));
	const lanes = $derived(recipe ? dataLanes(box, recipe) : []);
	const soundLinks = $derived(recipe ? linksOf(box, recipe, 'sound') : []);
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

	/** A line that just lost its effect shows its hint for a moment. Later the pointer or the cursor shows it. */
	const NEWS_TIME = 6000;
	const replaced = $derived(
		[...(recipe?.hints ?? [])].filter(([, { kind }]) => kind === 'replaced').map(([id]) => id)
	);
	let news = $state.raw<string[]>([]);
	// svelte-ignore state_referenced_locally
	let known = replaced;
	let newsEnd: ReturnType<typeof setTimeout> | undefined;
	$effect(() => {
		const fresh = replaced.filter((id) => !known.includes(id));
		known = replaced;
		if (!fresh.length) return;
		news = fresh;
		clearTimeout(newsEnd);
		newsEnd = setTimeout(() => (news = []), NEWS_TIME);
	});

	let coloring = $state(false);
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
	<!-- The frame is the box itself, seen from the inside. -->
	<div class="frame" data-frame>
		{#each recipe?.takes ?? [] as flow (flow)}
			<i
				class={['socket', 'in', flow]}
				data-node={inputOf(box.id, flow)}
				data-sound={flow === 'sound' ? inputOf(box.id, flow) : undefined}
			></i>
		{/each}
		<header style:background={stage.colorOf(box.id)}>
			<Picture size={26} aria-hidden="true" />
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
			<button
				type="button"
				class="icon"
				aria-label={m.color()}
				title={m.color()}
				aria-expanded={coloring}
				onclick={() => (coloring = !coloring)}
			>
				<Palette aria-hidden="true" />
			</button>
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
				<X size={20} aria-hidden="true" /><span class="wide">{m.close()}</span>
			</button>
		</header>
		{#if coloring}<ColorPicker {stage} {box} />{/if}
		<div class="recipe">
			<div class="inside">
				<SoundLanes player={stage.player} links={soundLinks} />
				<FlowDots player={stage.player} links={recipe?.links ?? []} />
				{#if recipe?.takes.length}
					<div class="end">
						{#if recipe.takes.includes('notes')}<i></i>{/if}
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
							news={news.includes(line.id)}
							lane={lanes[index]}
							{focusLine}
							bind:drop
						/>
					{/each}
				</ol>
				<div class="add">
					{#if recipe?.gives === 'notes'}<i></i>{/if}
					<button
						type="button"
						onclick={() => focusLine(editor.addLines(box, box.lines.length, ['']).id)}
					>
						<Plus size={20} aria-hidden="true" />{m.add_line()}
					</button>
				</div>
				{#if recipe?.gives}
					<div class="end">
						<p>{recipe.gives === 'notes' ? m.notes_out() : m.sound_out()}</p>
						{#if recipe.gives === 'notes'}<i></i>{/if}
					</div>
				{/if}
			</div>
		</div>
		{#if recipe?.gives}
			<i
				class={['socket', 'out', recipe.gives]}
				data-node={outputOf(box.id)}
				data-sound={recipe.gives === 'sound' ? outputOf(box.id) : undefined}
			></i>
		{/if}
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
		padding: 12px 14px 0;
		background: var(--bench);
		border-left: 3px solid var(--ink);
	}
	.words {
		padding-bottom: 28px;
	}
	[role='tablist'] {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin-bottom: 8px;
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
		background: var(--flow);
	}
	[role='tab'] i {
		width: 10px;
		height: 10px;
		border-radius: 50%;
	}
	[role='tab'].notes i {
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
		display: flex;
		flex-wrap: wrap;
		align-content: start;
		gap: 6px;
		min-height: 70px;
	}
	#word-list button {
		min-height: 32px;
		min-width: 32px;
		padding: 0 9px;
		font:
			15px ui-monospace,
			monospace;
		background: var(--card);
		border-color: var(--flow);
		border-radius: 8px;
	}
	@media (hover: hover) {
		#word-list button:hover {
			background: var(--soft);
		}
	}
	.frame {
		--lane-notes: 67px;
		--lane-sound: 87px;
		position: relative;
		display: flex;
		flex-direction: column;
		min-height: 0;
		background: var(--card);
		border: 3px solid var(--ink);
	}
	header {
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 12px 8px 8px 10px;
		border-bottom: 3px solid var(--ink);
	}
	header > :global(svg) {
		flex: none;
	}
	header input {
		flex: 1;
		min-width: 0;
		min-height: var(--press);
		padding: 0 6px;
		font: 700 20px system-ui;
		color: inherit;
		background: none;
		border: 0;
	}
	header input::placeholder {
		color: inherit;
		opacity: 1;
	}
	header button {
		background: var(--card);
	}
	.recipe {
		min-height: 0;
		overflow: auto;
	}
	.inside {
		position: relative;
		padding-right: 6px;
	}
	ol {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.end {
		position: relative;
		min-height: 40px;
	}
	.end p {
		margin: 0;
		padding: 9px 0 9px 108px;
		font-weight: 600;
	}
	.socket {
		position: absolute;
		left: var(--lane-sound);
	}
	.socket.notes {
		left: var(--lane-notes);
	}
	/* The lane of the data. */
	.end i,
	.add i {
		position: absolute;
		left: var(--lane-notes);
		background: var(--notes);
		top: 0;
		bottom: 0;
		width: 5px;
		margin-left: -2.5px;
	}
	.socket {
		z-index: 1;
		width: 22px;
		height: 22px;
		margin-left: -11px;
		border: 3px solid var(--card);
		outline: 2px solid var(--ink);
		border-radius: 50%;
	}
	.socket.notes {
		border-radius: 0;
	}
	.in {
		top: -13px;
	}
	.out {
		bottom: -13px;
	}
	.add {
		position: relative;
		padding: 4px 0 6px 106px;
	}
	.help {
		min-height: 46px;
		margin: 24px 0 0;
		padding: 0 0 10px;
	}
	@media (max-width: 860px), (max-height: 500px) {
		section {
			position: absolute;
			inset: 0;
			z-index: 5;
			padding: 6px 8px 0;
			border: 0;
		}
		.words {
			padding-bottom: 20px;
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
		.help {
			min-height: 30px;
			margin-top: 18px;
			padding-bottom: 6px;
		}
	}
	/* A phone on its side has little height, so all of it moves together. */
	@media (max-height: 500px) {
		section {
			overflow: auto;
		}
		.frame {
			flex: none;
		}
	}
</style>
