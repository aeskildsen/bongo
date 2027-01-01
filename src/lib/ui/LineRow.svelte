<script lang="ts">
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import Plus from '@lucide/svelte/icons/plus';
	import GripVertical from '@lucide/svelte/icons/grip-vertical';
	import Trash from '@lucide/svelte/icons/trash';
	import { m } from '#lib/paraglide/messages.js';
	import type { Box, Line } from '#lib/patch/patch.js';
	import { parseLine, placeOfNumber, valuesOf, writeBeats, splitExtra } from '#lib/recipe/line.js';
	import type { Lane } from '#lib/recipe/lanes.js';
	import type { Hint } from '#lib/recipe/recipe.js';
	import { suggest, suggestSamples } from '#lib/recipe/suggest.js';
	import { findWord } from '#lib/recipe/words.js';
	import { follow } from './drag.ts';
	import BeatRow from './BeatRow.svelte';
	import EchoEditor from './EchoEditor.svelte';
	import EnvelopeEditor from './EnvelopeEditor.svelte';
	import IconButton from './IconButton.svelte';
	import { LastNumber, StepLight } from './lights.svelte.ts';
	import SamplePicker from './SamplePicker.svelte';
	import SampleSettings from './SampleSettings.svelte';
	import SettingsPicture from './SettingsPicture.svelte';
	import Slider from './Slider.svelte';
	import WordPicture from './WordPicture.svelte';
	import { own } from './own.svelte.ts';
	import { once } from './press.ts';
	import type { Stage } from './stage.svelte.ts';

	interface Props {
		stage: Stage;
		box: Box;
		line: Line;
		number: number;
		hint: Hint | undefined;
		/** The hint is new, so it shows without a pointer. */
		news: boolean;
		/** The data that goes past this line, or in and out of it. */
		lane: Lane | undefined;
		/** Moves the text cursor to a different line. */
		focusLine: (id: string) => void;
		/** The list of words is open for this line. */
		picking: boolean;
		/** Opens the list of words, for this line or for a new line below it. */
		pick: (where: 'here' | 'below') => void;
		/** The line that a person drags now, and its new place. */
		drop: { from: number; to: number } | null;
	}
	let {
		stage,
		box,
		line,
		number,
		hint,
		news,
		lane,
		focusLine,
		picking,
		pick,
		drop = $bindable()
	}: Props = $props();

	const editor = $derived(stage.editor);
	const index = $derived(number - 1);
	const parsed = $derived(parseLine(line.text));
	const word = $derived(findWord(parsed.word));
	// svelte-ignore state_referenced_locally
	const last = new LastNumber(stage.player, () => line);
	const shownNumber = $derived(last.midi === null ? null : String(+last.midi.toFixed(1)));
	// svelte-ignore state_referenced_locally
	const light = new StepLight(stage.player, () => line.id);
	/** The number in the text that plays now. A rhythm has its own squares for this. */
	const step = $derived(
		light.step < 0 || !word || word.pattern ? null : placeOfNumber(line.text, light.step)
	);
	let scrolled = $state(0);
	const settings = $derived(
		Object.fromEntries(
			Object.entries(valuesOf({ ...parsed, settings: line.settings })).filter(([name]) =>
				word?.settings.some((param) => param.name === name)
			)
		)
	);
	const settingNames: Record<string, () => string> = { feedback: m.feedback, gap: m.gap };
	const change = (name: string, value: number) => editor.setSetting(line, name, value);

	/** The settings of a recorded sound are always open, because its picture shows what you hear. */
	const folds = $derived(word && word.settings.length > 0 && !word.sample);

	let typing = $state(false);
	let unfolded = $state(false);
	let moving = $state(false);
	let row: HTMLElement;

	const suggestions = $derived(
		hint?.kind === 'unknown-word'
			? suggest(hint.word)
			: hint?.kind === 'unknown-sample'
				? suggestSamples(hint.word, own.names)
				: []
	);
	/** A word is not wrong while a person still types it. */
	const unknown = $derived(hint?.kind === 'unknown-word' || hint?.kind === 'unknown-sample');
	const wrong = $derived(hint?.kind === 'extra-word' || (unknown && !typing));

	function use(name: string) {
		if (hint?.kind === 'unknown-sample') editor.setSample(line, name);
		else editor.setWord(line, line.text.trim().replace(/^[^\s,]+/, name), { ...line.settings });
		focusLine(line.id);
	}
	function splitLine() {
		const [own, extra] = splitExtra(line.text);
		editor.setText(line, own);
		focusLine(editor.addLines(box, number, [extra]).id);
	}

	function keydown(event: KeyboardEvent & { currentTarget: HTMLInputElement }) {
		const { key, altKey, currentTarget: input } = event;
		const step = key === 'ArrowUp' ? -1 : key === 'ArrowDown' ? 1 : 0;
		if (key === 'Enter') {
			const above = input.selectionStart === 0 && line.text !== '';
			focusLine(editor.addLines(box, above ? index : number, ['']).id);
		} else if (key === 'Backspace' && line.text === '' && box.lines.length > 1) {
			const next = box.lines[index ? index - 1 : 1];
			editor.removeLine(box, line);
			focusLine(next.id);
		} else if (step && altKey) {
			editor.moveLine(box, line, index + step);
			focusLine(line.id);
		} else if (step && box.lines[index + step]) focusLine(box.lines[index + step].id);
		else if (!step) return;
		event.preventDefault();
	}

	function paste(event: ClipboardEvent) {
		const texts = (event.clipboardData?.getData('text') ?? '')
			.split(/\r?\n/)
			.map((text) => text.trim())
			.filter(Boolean);
		if (texts.length < 2) return;
		event.preventDefault();
		focusLine(editor.addLines(box, line.text.trim() ? number : index, texts).id);
	}

	/**
	 * A mark shows where the line will go. The line moves only when the pointer goes up: a new order
	 * can give the box a new socket, and then the list itself moves.
	 */
	function drag(event: PointerEvent) {
		if (event.button) return;
		const at = ({ clientY }: PointerEvent) => {
			const rows = [...row.parentElement!.querySelectorAll('[data-row]')].map((other) =>
				other.getBoundingClientRect()
			);
			const to = rows.findIndex(({ bottom }) => clientY < bottom);
			return to < 0 ? rows.length - 1 : to;
		};
		follow(
			event,
			(_, move) => (drop = { from: index, to: at(move) }),
			(moved, up) => {
				if (moved) editor.moveLine(box, line, at(up));
				else moving = !moving;
				drop = null;
			}
		);
	}
	function gripKeydown(event: KeyboardEvent) {
		const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
		if (event.key === 'Enter' || event.key === ' ') moving = !moving;
		else if (step) {
			const grip = event.currentTarget as HTMLElement;
			editor.moveLine(box, line, index + step);
			requestAnimationFrame(() => grip.focus());
		} else return;
		event.preventDefault();
	}
</script>

<li
	bind:this={row}
	data-row
	class={{
		wrong,
		replaced: hint?.kind === 'replaced',
		dragged: drop?.from === index,
		before: drop?.to === index && drop.to < drop.from,
		after: drop?.to === index && drop.to > drop.from
	}}
>
	{#if lane?.above}<i class="lane above"></i>{/if}
	{#if lane?.below}<i class="lane below"></i>{/if}
	<div class="line">
		<IconButton
			icon={GripVertical}
			label={m.move_line({ number })}
			class="flat"
			aria-expanded={moving}
			onpointerdown={drag}
			onkeydown={gripKeydown}
		/>
		{#if moving}
			<IconButton
				icon={ArrowUp}
				label={m.move_up()}
				disabled={index === 0}
				onclick={() => editor.moveLine(box, line, index - 1)}
			/>
			<IconButton
				icon={ArrowDown}
				label={m.move_down()}
				disabled={number === box.lines.length}
				onclick={() => editor.moveLine(box, line, index + 1)}
			/>
		{/if}
		<span class="place" data-node={line.id}>
			{#if word?.takes === 'notes' && word.gives === 'sound'}<i class="branch"></i>{/if}
			<button
				type="button"
				class={['sign', 'flat', word?.gives ?? 'empty']}
				data-sound={word?.gives === 'sound' ? line.id : undefined}
				aria-label={m.change_word({ number })}
				title={m.change_word({ number })}
				aria-expanded={picking}
				onmousedown={(event) => event.preventDefault()}
				onclick={() => pick('here')}
			>
				{#if word?.gives === 'notes' && shownNumber}
					<b class={{ long: shownNumber.length > 3 }}>{shownNumber}</b>
				{:else if word}<WordPicture word={parsed.word} sample={parsed.sample} size={16} />
				{:else}<Plus size={16} aria-hidden="true" />{/if}
			</button>
		</span>
		<span class="text">
			{#if step}
				<span class="steps">
					<i
						data-step
						style:left="calc({step.start}ch - {scrolled}px)"
						style:width="{step.length}ch"
					></i>
				</span>
			{/if}
			<input
				type="text"
				lang="en"
				value={line.text}
				data-line={line.id}
				aria-label={m.line({ number })}
				aria-invalid={wrong}
				aria-describedby="hint-{line.id}"
				spellcheck="false"
				autocomplete="off"
				autocapitalize="none"
				oninput={(event) => editor.setText(line, event.currentTarget.value)}
				onkeydown={keydown}
				onpaste={paste}
				onscroll={(event) => (scrolled = event.currentTarget.scrollLeft)}
				onfocus={() => (typing = true)}
				onblur={() => {
					typing = false;
					editor.leaveLine(line);
				}}
			/>
		</span>
		{#if folds}
			<button
				type="button"
				class={['icon', 'picture', { chosen: unfolded }]}
				aria-label={m.settings({ word: parsed.word })}
				title={m.settings({ word: parsed.word })}
				aria-expanded={unfolded}
				onclick={() => (unfolded = !unfolded)}
			>
				<SettingsPicture {settings} />
			</button>
		{/if}
		<IconButton
			icon={Trash}
			label={m.remove_line({ number })}
			size={20}
			class="flat"
			onclick={once(() => {
				const next = box.lines[index + 1] ?? box.lines[index - 1];
				editor.removeLine(box, line);
				focusLine((next ?? box.lines[0]).id);
			})}
		/>
	</div>
	{#if unfolded && word && folds}
		<div class="fold display">
			{#if 'start' in settings}
				<EnvelopeEditor player={stage.player} line={line.id} {settings} {change} />
			{:else}
				{#if parsed.word === 'echo'}<EchoEditor {editor} {line} />{/if}
				{#each word.settings as param (param.name)}
					<Slider
						label={settingNames[param.name]()}
						flow={word.gives}
						range={param}
						value={settings[param.name]}
						shown={param.name === 'gap' ? writeBeats(settings[param.name]) : undefined}
						change={(value) => change(param.name, value)}
					/>
				{/each}
			{/if}
		</div>
	{/if}
	{#if word?.sample}
		<div class="fold display"><SampleSettings {stage} {line} {settings} {change} /></div>
	{/if}
	{#if word?.sample}<div class="fold display"><SamplePicker {stage} {line} /></div>{/if}
	{#if word?.pattern}<div class="fold display"><BeatRow {stage} {line} /></div>{/if}
	<p id="hint-{line.id}" class={['hint', { shown: hint && hint.kind !== 'replaced', news }]}>
		{#if hint?.kind === 'unknown-word' || hint?.kind === 'unknown-sample'}
			{#if wrong}
				{(hint.kind === 'unknown-word' ? m.hint_unknown : m.hint_sample)({ word: hint.word })}
			{/if}
			{#if suggestions.length}
				{m.hint_mean()}
				{#each suggestions as name (name)}
					<button type="button" class="small" lang="en" onclick={() => use(name)}>{name}</button>
				{/each}
			{/if}
		{:else if hint?.kind === 'extra-word'}
			{m.hint_extra()}
			<button type="button" class="small" onclick={splitLine}>
				{m.hint_split({ word: hint.word })}
			</button>
		{:else if hint?.kind === 'unused-notes'}{m.hint_unused()}
		{:else if hint?.kind === 'replaced'}{m.hint_replaced({ word: hint.word })}
		{:else if hint?.kind === 'second-sound'}{m.hint_second()}
		{:else if hint?.kind === 'silent'}{m.hint_silent()}
		{:else if hint?.kind === 'early'}{m.hint_early()}
		{/if}
	</p>
	{#if number < box.lines.length}
		<button
			type="button"
			class={['insert', 'flat', word?.gives]}
			aria-label={m.insert_after({ number })}
			title={m.insert_after({ number })}
			onmousedown={(event) => event.preventDefault()}
			onclick={() => pick('below')}
		>
			<Plus size={16} aria-hidden="true" />
		</button>
	{/if}
</li>

<style>
	li {
		position: relative;
		/* The margins stay inside, so that the lanes have no holes. */
		display: flow-root;
		--mark: 6px;
		border-left: var(--mark) solid transparent;
	}
	.wrong {
		border-color: var(--bad);
	}
	.dragged {
		opacity: 0.5;
	}
	.before {
		box-shadow: 0 -5px 0 var(--sound);
	}
	.after {
		box-shadow: 0 5px 0 var(--sound);
	}
	.line {
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}
	.line > :global(.flat) {
		color: var(--quiet);
		touch-action: none;
	}
	/* The lane of the data. The frame sets its place. */
	.lane {
		position: absolute;
		left: calc(var(--lane-notes) - 8.5px);
		width: 5px;
		background: var(--notes);
	}
	.above {
		top: 0;
		height: calc(var(--press) / 2);
	}
	.below {
		top: calc(var(--press) / 2);
		bottom: 0;
	}
	.place {
		position: relative;
		flex: none;
		width: 46px;
		height: 24px;
	}
	/* A sound source takes data from the first lane, and puts sound in the second one. */
	.branch {
		position: absolute;
		top: 9.5px;
		left: 10.5px;
		width: 22px;
		height: 5px;
		background: var(--notes);
	}
	/* The word of the line as a picture, or the last number. A press changes the word. */
	.sign {
		--face: none;
		--face-hover: none;
		position: absolute;
		left: 0;
		width: 26px;
		min-width: 0;
		height: 24px;
		min-height: 0;
		padding: 0;
		border: 0;
		color: var(--on-strong);
	}
	/* A finger needs more place than the picture. */
	.sign::before {
		content: '';
		position: absolute;
		inset: -4px -6px;
	}
	.sign.sound {
		--face: var(--sound);
		--face-hover: var(--sound);
		left: 20px;
		border-radius: 50%;
	}
	.sign.notes {
		--face: var(--notes);
		--face-hover: var(--notes);
		border-radius: var(--round-small);
	}
	.sign.empty {
		left: 10px;
		color: var(--ink);
	}
	.sign[aria-expanded='true'] {
		outline: var(--stroke) solid var(--ink);
		outline-offset: 1px;
	}
	/* It is between two lines, on the lane. It shows only near the pointer, so that the recipe is calm. */
	.insert {
		--face: var(--card);
		position: absolute;
		z-index: 1;
		/* In the middle between two signs. */
		bottom: -10px;
		left: calc(var(--lane-notes) - 18px);
		width: 24px;
		min-width: 0;
		height: 24px;
		min-height: 0;
		padding: 0;
		border-radius: 50%;
		border-color: var(--ink);
		opacity: 0;
	}
	.insert.sound {
		left: calc(var(--lane-sound) - 18px);
	}
	li:hover .insert,
	li:focus-within .insert {
		opacity: 1;
	}
	.sign b {
		font-size: var(--text-tiny);
	}
	/* Five characters must fit in the sign. */
	.sign .long {
		letter-spacing: -0.06em;
		font-weight: 600;
	}
	/* An empty sign: the number that leaves this line does nothing. */
	.replaced .sign.notes {
		--face: var(--card);
		--face-hover: var(--card);
		color: var(--ink);
		box-shadow: inset 0 0 0 3px var(--notes);
	}
	.replaced input {
		color: var(--quiet);
	}
	.text {
		position: relative;
		display: flex;
		flex: 1;
		min-width: 90px;
	}
	/* The light is behind the text, with the same font, so that one "ch" is one character. */
	.steps {
		position: absolute;
		inset: 0 8px;
		overflow: hidden;
		font: var(--text-code) var(--font-code);
	}
	.steps i {
		position: absolute;
		top: 9px;
		bottom: 9px;
		/* A light orange, so that the text is easy to read. */
		background: color-mix(in srgb, var(--notes-lit) 55%, var(--card));
		box-shadow: var(--lift);
	}
	input {
		position: relative;
		width: 100%;
		min-height: var(--press);
		padding: 0 var(--space-3);
		font: var(--text-code) var(--font-code);
		color: inherit;
		background: none;
		border: 0;
		border-bottom: var(--stroke) solid var(--line);
	}
	.wrong input {
		border-color: var(--bad);
	}
	.picture {
		padding: 0 var(--space-2);
	}
	.fold {
		/* On a phone, the lanes go behind it. */
		position: relative;
		z-index: 3;
		margin: var(--space-3) 0 var(--space-3) calc(var(--beside-lanes) - var(--space-3));
		padding: var(--space-3) var(--space-4);
	}
	.hint {
		margin: var(--space-1) 0 var(--space-2) var(--beside-lanes);
		color: var(--quiet);
	}
	/* The place of the hint does not change its height, so that nothing moves below the pointer. */
	.shown {
		min-height: 34px;
	}
	/* The place is always there, so that nothing moves when the text comes. */
	.replaced .hint {
		margin-block: 0 var(--space-1);
		visibility: hidden;
	}
	.replaced:hover .hint,
	.replaced:focus-within .hint,
	.replaced .news {
		visibility: visible;
	}
	.wrong .hint {
		color: var(--bad);
	}
	.small {
		min-height: 32px;
		min-width: 32px;
		padding: 0 var(--space-3);
	}
	@media (max-width: 540px) {
		.fold {
			margin-left: calc(var(--beside-lanes) - 66px);
			padding: var(--space-3);
		}
		.hint {
			margin-left: calc(var(--beside-lanes) - 18px);
			font-size: var(--text-small);
		}
	}
</style>
