<!-- The inside of a box: its recipe, one word on each line. -->
<script lang="ts">
	import { boxName, kindName } from '#lib/patch/names.js';
	import Palette from '@lucide/svelte/icons/palette';
	import Pointer from '@lucide/svelte/icons/pointer';
	import Plus from '@lucide/svelte/icons/plus';
	import X from '@lucide/svelte/icons/x';
	import { onMount, tick } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import type { Box, Line } from '#lib/patch/patch.js';
	import { parseLine } from '#lib/recipe/line.js';
	import { findWord, WORDS, type Category } from '#lib/recipe/words.js';
	import { dataLanes, linksOf } from '#lib/recipe/lanes.js';
	import { placeFor } from '#lib/recipe/place.js';
	import { inputOf, outputOf, type Hint } from '#lib/recipe/recipe.js';
	import { iconFor } from './icons.ts';
	import IconButton from './IconButton.svelte';
	import LookPicker from './LookPicker.svelte';
	import FlowDots from './FlowDots.svelte';
	import Socket from './Socket.svelte';
	import SoundLanes from './SoundLanes.svelte';
	import LineRow from './LineRow.svelte';
	import WordPicker from './WordPicker.svelte';
	import { touch } from './screen.ts';
	import type { Stage } from './stage.svelte.ts';

	let { stage, box }: { stage: Stage; box: Box } = $props();

	const editor = $derived(stage.editor);
	const recipe = $derived(editor.graph.recipes.get(box.id));
	const Picture = $derived(iconFor(box));
	const lanes = $derived(recipe ? dataLanes(box, recipe) : []);
	const soundLinks = $derived(recipe ? linksOf(box, recipe, 'sound') : []);
	const helpFor = (word: string) =>
		(m as unknown as Record<string, () => string>)[`word_${word}`]();
	const wordAt = (id: string | null) =>
		parseLine(box.lines.find((line) => line.id === id)?.text ?? '').word;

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

	let styling = $state(false);
	let drop = $state<{ from: number; to: number } | null>(null);
	let panel: HTMLElement;
	/** The help is about the line where the text cursor was. */
	let lastLine = $state<string | null>(null);
	const help = $derived(findWord(wordAt(lastLine)) ? helpFor(wordAt(lastLine)) : '');

	/**
	 * Puts the text cursor in a line. A person with a mouse gets the cursor only from a click on the
	 * text, because the letters must continue to play.
	 */
	async function focusLine(id: string) {
		if (stage.byPointer) return showLine(id);
		await tick();
		const input = panel.querySelector<HTMLInputElement>(`[data-line="${id}"]`);
		input?.focus();
		input?.setSelectionRange(input.value.length, input.value.length);
	}
	/** The text cursor stays away, so that a person can try the next word at once. */
	async function showLine(id: string) {
		lastLine = id;
		await tick();
		panel.querySelector(`[data-line="${id}"]`)?.scrollIntoView({ block: 'nearest' });
	}
	/**
	 * The list of words is open for a line, or for a new line at a place. The new line comes with the
	 * first word that a person chooses.
	 */
	let picker = $state.raw<{
		line: string | null;
		place: number;
		/** The person chose the place, so the word goes exactly there. */
		exact: boolean;
		id: number;
	} | null>(null);
	/** What a line had with each word before, so that a melody comes back with its word. */
	const tried = new Map<string, Line>();
	/** An effect above the sound does something when a cable brings a different sound. */
	const hintOf = (id: string): Hint | undefined => {
		const hint = recipe?.hints.get(id);
		const hears = editor.patch.cables.some(
			({ from, to }) => to === box.id && editor.gives(from) === 'sound'
		);
		return hint?.kind === 'early' && hears ? undefined : hint;
	};
	let pickers = 0;
	const picked = $derived(box.lines.findIndex(({ id }) => id === picker?.line));
	const pickerPlace = $derived(
		picked < 0 ? Math.min(picker?.place ?? 0, box.lines.length) : picked + 1
	);
	/** The lines, with the list of words between them. */
	const rows = $derived.by(() => {
		const all: ({ key: string; line: Line; index: number } | { key: string; line: null })[] =
			box.lines.map((line, index) => ({ key: line.id, line, index }));
		if (picker) all.splice(pickerPlace, 0, { key: `picker:${picker.id}`, line: null });
		return all;
	});
	/** The words that a person most likely needs at this place. */
	function likelyCategory(place: number): Category {
		const above = box.lines.slice(0, place).map(({ text }) => findWord(parseLine(text).word));
		const flow = above.findLast((word) => word)?.gives;
		return flow ? `change-${flow}` : 'make-sound';
	}
	const playsKeys = () => Boolean(document.activeElement?.closest('.keys'));

	async function openPicker(place: number, line: string | null = null, exact = true) {
		if (line && picker?.line === line) return closePicker();
		picker = { line, place, exact, id: pickers++ };
		await tick();
		const list = panel.querySelector('.picker');
		list?.scrollIntoView({ block: 'nearest' });
		if (playsKeys()) return;
		const find = (selector: string) => list?.querySelector<HTMLElement>(selector);
		const first = find('[aria-pressed=true]') ?? find('[aria-selected=true]');
		first?.focus({ preventScroll: true });
	}
	/** The text cursor goes to the line, but not away from the keys of a keyboard. */
	function closePicker(back = box.lines[picked]?.id) {
		const inside = panel.querySelector('.picker')?.contains(document.activeElement);
		picker = null;
		if (inside && back && !stage.byPointer) focusLine(back);
		else if (inside) {
			panel.querySelector<HTMLElement>('[data-add]')?.focus({ preventScroll: true });
		}
	}
	function choose(word: string) {
		let line = box.lines[picked];
		const { example, numbers } = WORDS[word];
		if (!line) {
			const texts = box.lines.map(({ text }) => text);
			const place = picker?.exact === false ? placeFor(word, texts) : pickerPlace;
			line = editor.addLines(box, place, [example]);
		} else {
			const old = parseLine(line.text);
			// An amount from 0 to 10 means "how much" for all words, so it stays.
			const [amount] = findWord(old.word)?.numbers ?? [];
			const same = amount?.name === 'amount' && numbers[0]?.name === 'amount';
			const text = same && old.numbers.length ? `${word} ${old.numbers[0]}` : example;
			if (old.word !== word) {
				tried.set(`${line.id}:${old.word}`, { ...$state.snapshot(line) });
				const before = same ? undefined : tried.get(`${line.id}:${word}`);
				editor.setWord(line, before?.text ?? text, before?.settings);
			}
		}
		closePicker(line.id);
		showLine(line.id);
	}
	function keydown(event: KeyboardEvent) {
		if (event.key !== 'Escape' || !picker) return;
		event.stopPropagation();
		closePicker();
	}

	onMount(() => {
		if (touch.current)
			panel.querySelector<HTMLElement>('[data-add]')?.focus({ preventScroll: true });
		focusLine(box.lines[0]?.id);
		// An empty box shows at once what can go into it.
		if (box.lines.every(({ text }) => !text.trim())) {
			picker = { line: box.lines[0].id, place: 0, exact: true, id: pickers++ };
		}
	});
</script>

<!-- Escape closes the list of words first. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section bind:this={panel} aria-label={m.recipe()} onkeydown={keydown}>
	<!-- The frame is the box itself, seen from the inside. -->
	<div class="frame plate" style:--tint={stage.colorOf(box.id)} data-frame>
		{#each recipe?.takes ?? [] as flow (flow)}
			<i
				class={['socket', 'in', flow]}
				data-node={inputOf(box.id, flow)}
				data-sound={flow === 'sound' ? inputOf(box.id, flow) : undefined}
			>
				<Socket {flow} />
			</i>
		{/each}
		<header>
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
			<IconButton
				icon={Palette}
				label={m.look()}
				class={{ chosen: styling }}
				aria-expanded={styling}
				onclick={() => (styling = !styling)}
			/>
			<!-- A change must be easy to hear, also when the recipe hides the box. -->
			{#if recipe?.takes.includes('notes')}
				<IconButton
					icon={Pointer}
					label={m.poke({ name: boxName(box) })}
					onclick={() => stage.player.poke(inputOf(box.id, 'notes'))}
				/>
			{/if}
			<button type="button" onclick={() => stage.close()}>
				<X size={20} aria-hidden="true" /><span class="wide">{m.close()}</span>
			</button>
		</header>
		{#if styling}<LookPicker {stage} {box} />{/if}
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
					{#each rows as row (row.key)}
						{#if row.line}
							<LineRow
								{stage}
								{box}
								line={row.line}
								number={row.index + 1}
								hint={hintOf(row.line.id)}
								news={news.includes(row.line.id)}
								lane={lanes[row.index]}
								{focusLine}
								bind:drop
								picking={picker?.line === row.line.id}
								pick={(where) =>
									where === 'here' ? openPicker(row.index, row.line.id) : openPicker(row.index + 1)}
							/>
						{:else}
							<li class="choice">
								{#if lanes[pickerPlace - 1]?.below}<i></i>{/if}
								<WordPicker
									start={likelyCategory(pickerPlace)}
									word={parseLine(box.lines[picked]?.text ?? '').word}
									{choose}
									close={() => closePicker()}
								/>
							</li>
						{/if}
					{/each}
				</ol>
				<div class="add">
					{#if recipe?.gives === 'notes'}<i></i>{/if}
					<button
						type="button"
						data-add
						onmousedown={(event) => event.preventDefault()}
						onclick={() => openPicker(box.lines.length, null, false)}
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
			>
				<Socket flow={recipe.gives} />
			</i>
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
		padding: 0 var(--space-4);
		background: var(--bench);
	}
	.frame {
		/* The lanes of data and of sound, and the text beside them. */
		--lane-notes: 67px;
		--lane-sound: 87px;
		--beside-lanes: 106px;
		/* The sockets are on the edge of the frame. */
		--socket-room: 26px;
		position: relative;
		display: flex;
		flex-direction: column;
		min-height: 0;
		margin-top: var(--socket-room);
		border: var(--stroke) solid var(--rim);
	}
	header {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-4) var(--space-3) var(--space-3);
	}
	header > :global(svg) {
		flex: none;
	}
	header input {
		flex: 1;
		min-width: 0;
		min-height: var(--press);
		padding: 0 var(--space-2);
		font: 700 var(--text-code) var(--font);
		color: inherit;
		background: none;
		border: 0;
		/* You can write here. */
		border-bottom: var(--stroke-quiet) solid var(--rim);
	}
	header input::placeholder {
		color: inherit;
		opacity: 1;
	}
	.recipe {
		min-height: 0;
		overflow: auto;
	}
	.inside {
		position: relative;
		padding-right: var(--space-2);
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
		padding: var(--space-3) 0 var(--space-3) var(--beside-lanes);
		font-weight: 600;
	}
	.socket {
		position: absolute;
		z-index: 4;
		left: calc(var(--lane-sound) - 11px);
	}
	.socket.notes {
		left: calc(var(--lane-notes) - 11px);
	}
	.in {
		top: -13px;
	}
	.out {
		bottom: -13px;
	}
	.choice {
		position: relative;
		padding: var(--space-2) 0 var(--space-3) var(--beside-lanes);
	}
	/* The lane of the data. */
	.end i,
	.add i,
	.choice > i {
		position: absolute;
		left: calc(var(--lane-notes) - 2.5px);
		background: var(--notes);
		top: 0;
		bottom: 0;
		width: 5px;
	}
	.add {
		position: relative;
		padding: var(--space-2) 0 var(--space-3) var(--beside-lanes);
	}
	.help {
		min-height: 46px;
		margin: var(--space-6) 0 0;
		padding: 0 0 var(--space-3);
	}
	/* The words need all of a narrow panel. */
	@media (max-width: 1300px), (max-height: 500px) {
		.choice {
			padding-left: var(--space-2);
		}
	}
	@media (max-width: 860px), (max-height: 500px) {
		section {
			position: absolute;
			inset: 0;
			z-index: 5;
			padding: 0 var(--space-3);
		}
		.frame {
			--socket-room: 20px;
		}
		.help {
			min-height: 30px;
			padding-bottom: var(--space-2);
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
		/* The button that closes the recipe is always there. */
		header {
			position: sticky;
			top: 0;
			z-index: 5;
		}
	}
</style>
