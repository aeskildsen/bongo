<script lang="ts">
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import GripVertical from '@lucide/svelte/icons/grip-vertical';
	import X from '@lucide/svelte/icons/x';
	import { m } from '#lib/paraglide/messages.js';
	import type { Box, Line } from '#lib/patch/patch.js';
	import { parseLine, valuesOf, writeBeats } from '#lib/recipe/line.js';
	import type { Lanes } from '#lib/recipe/lanes.js';
	import type { Hint } from '#lib/recipe/recipe.js';
	import { suggest } from '#lib/recipe/suggest.js';
	import { findWord } from '#lib/recipe/words.js';
	import { follow } from './drag.ts';
	import BeatRow from './BeatRow.svelte';
	import EchoEditor from './EchoEditor.svelte';
	import EnvelopeEditor from './EnvelopeEditor.svelte';
	import LineSignal from './LineSignal.svelte';
	import { narrow } from './screen.ts';
	import SettingsPicture from './SettingsPicture.svelte';
	import Slider from './Slider.svelte';
	import type { Stage } from './stage.svelte.ts';

	interface Props {
		stage: Stage;
		box: Box;
		line: Line;
		number: number;
		hint: Hint | undefined;
		/** The data and the sound that go past this line, or in and out of it. */
		lanes: Lanes | undefined;
		/** Moves the text cursor to a different line. */
		focusLine: (id: string) => void;
		/** The line that a person drags now, and its new place. */
		drop: { from: number; to: number } | null;
	}
	let { stage, box, line, number, hint, lanes, focusLine, drop = $bindable() }: Props = $props();

	const editor = $derived(stage.editor);
	const index = $derived(number - 1);
	const parsed = $derived(parseLine(line.text));
	const word = $derived(findWord(parsed.word));
	const settings = $derived(
		Object.fromEntries(
			Object.entries(valuesOf({ ...parsed, settings: line.settings })).filter(([name]) =>
				word?.settings.some((param) => param.name === name)
			)
		)
	);
	const settingNames: Record<string, () => string> = { feedback: m.feedback, gap: m.gap };
	const change = (name: string, value: number) => editor.setSetting(line, name, value);

	let typing = $state(false);
	let unfolded = $state(false);
	let moving = $state(false);
	let row: HTMLElement;

	const suggestions = $derived(hint?.kind === 'unknown-word' ? suggest(hint.word) : []);
	/** A word is not wrong while a person still types it. */
	const wrong = $derived(hint?.kind === 'extra-word' || (hint?.kind === 'unknown-word' && !typing));

	function use(name: string) {
		editor.setText(line, line.text.trim().replace(/^\S+/, name));
		focusLine(line.id);
	}
	function splitLine(extra: string) {
		const parts = line.text.trim().split(/\s+/);
		const at = parts.findIndex((part, i) => i > 0 && part.toLowerCase() === extra);
		editor.setText(line, parts.slice(0, at).join(' '));
		focusLine(editor.addLines(box, number, [parts.slice(at).join(' ')]).id);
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
			const rows = [...row.parentElement!.children].map((other) => other.getBoundingClientRect());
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
	class={{
		wrong,
		dragged: drop?.from === index,
		before: drop?.to === index && drop.to < drop.from,
		after: drop?.to === index && drop.to > drop.from
	}}
>
	{#each ['notes', 'sound'] as const as flow (flow)}
		{#if lanes?.[flow].above}<i class={['lane', 'above', flow]}></i>{/if}
		{#if lanes?.[flow].below}<i class={['lane', 'below', flow]}></i>{/if}
	{/each}
	<div class="line">
		<button
			type="button"
			class="icon plain"
			aria-label={m.move_line({ number })}
			title={m.move_line({ number })}
			aria-expanded={moving}
			onpointerdown={drag}
			onkeydown={gripKeydown}
		>
			<GripVertical aria-hidden="true" />
		</button>
		{#if moving}
			<button
				type="button"
				class="icon"
				aria-label={m.move_up()}
				title={m.move_up()}
				disabled={index === 0}
				onclick={() => editor.moveLine(box, line, index - 1)}
			>
				<ArrowUp aria-hidden="true" />
			</button>
			<button
				type="button"
				class="icon"
				aria-label={m.move_down()}
				title={m.move_down()}
				disabled={number === box.lines.length}
				onclick={() => editor.moveLine(box, line, index + 1)}
			>
				<ArrowDown aria-hidden="true" />
			</button>
		{/if}
		<span class="place" data-node={line.id}>
			{#if word?.takes === 'notes' && word.gives === 'sound'}<i class="branch"></i>{/if}
			{#if word}{@render sign(word.takes === word.gives, word.gives)}{/if}
		</span>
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
			onfocus={() => (typing = true)}
			onblur={() => {
				typing = false;
				editor.leaveLine(line);
			}}
		/>
		{#if word?.settings.length}
			<button
				type="button"
				class={['icon', 'picture', { unfolded }]}
				aria-label={m.settings({ word: parsed.word })}
				title={m.settings({ word: parsed.word })}
				aria-expanded={unfolded}
				onclick={() => (unfolded = !unfolded)}
			>
				<SettingsPicture {settings} />
			</button>
		{/if}
		{#if word && !narrow.current}<LineSignal
				player={stage.player}
				line={line.id}
				flow={word.gives}
			/>{/if}
		<button
			type="button"
			class="icon plain"
			aria-label={m.remove_line({ number })}
			title={m.remove_line({ number })}
			onclick={() => {
				const next = box.lines[index + 1] ?? box.lines[index - 1];
				editor.removeLine(box, line);
				focusLine((next ?? box.lines[0]).id);
			}}
		>
			<X aria-hidden="true" />
		</button>
	</div>
	{#if unfolded && word?.settings.length}
		<div class="fold">
			{#if 'start' in settings}
				<EnvelopeEditor {settings} {change} />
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
	{#if word?.pattern}<div class="fold"><BeatRow {stage} {line} /></div>{/if}
	<p id="hint-{line.id}" class={['hint', { shown: hint }]}>
		{#if hint?.kind === 'unknown-word'}
			{#if wrong}{m.hint_unknown({ word: hint.word })}{/if}
			{#if suggestions.length}
				{m.hint_mean()}
				{#each suggestions as name (name)}
					<button type="button" class="small" lang="en" onclick={() => use(name)}>{name}</button>
				{/each}
			{/if}
		{:else if hint?.kind === 'extra-word'}
			{m.hint_extra()}
			<button type="button" class="small" onclick={() => splitLine(hint.word)}>
				{m.hint_split({ word: hint.word })}
			</button>
		{:else if hint?.kind === 'unused-notes'}{m.hint_unused()}
		{:else if hint?.kind === 'second-sound'}{m.hint_second()}
		{/if}
	</p>
</li>

{#snippet sign(changes: boolean, flow: string)}
	<span
		class={['sign', flow]}
		role="img"
		aria-label={changes ? m.changes() : m.adds()}
		title={changes ? m.changes() : m.adds()}
	>
		{changes ? '~' : '+'}
	</span>
{/snippet}

<style>
	li {
		position: relative;
		/* The margins stay inside, so that the lanes have no holes. */
		display: flow-root;
		border-left: 6px solid transparent;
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
		gap: 4px;
	}
	.plain {
		border-color: transparent;
		touch-action: none;
	}
	/* The lanes start at the inside of the frame. The frame sets their places. */
	.lane {
		position: absolute;
		left: calc(var(--lane-notes) - 6px);
		width: 5px;
		margin-left: -2.5px;
		background: var(--notes);
	}
	.lane.sound {
		left: calc(var(--lane-sound) - 6px);
		background: var(--sound);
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
		height: 26px;
	}
	/* A sound source takes data from the first lane, and puts sound in the second one. */
	.branch {
		position: absolute;
		top: 10.5px;
		left: 10.5px;
		width: 22px;
		height: 5px;
		background: var(--notes);
		border-radius: 3px 0 0 3px;
	}
	.sign {
		position: absolute;
		left: 0;
		width: 26px;
		height: 26px;
		border-radius: 50%;
		display: grid;
		place-content: center;
		font: 700 20px/1 system-ui;
		color: #fff;
	}
	.sign.sound {
		left: 20px;
		background: var(--sound);
	}
	.sign.notes {
		background: var(--notes);
		border-radius: 4px;
	}
	input {
		flex: 1;
		min-width: 90px;
		min-height: var(--press);
		padding: 0 8px;
		font:
			18px ui-monospace,
			monospace;
		color: inherit;
		background: none;
		border: 0;
		border-bottom: 2px solid var(--line);
	}
	.wrong input {
		border-color: var(--bad);
	}
	.picture {
		padding: 0 4px;
		border-color: var(--line);
	}
	.unfolded {
		background: #fff3c4;
		border-color: var(--ink);
	}
	.fold {
		margin: 6px 0 6px 98px;
		padding: 10px 14px;
		background: var(--paper);
		border-radius: 10px;
	}
	.hint {
		margin: 2px 0 4px 106px;
		font-size: 15px;
		color: var(--quiet);
	}
	/* The place of the hint does not change its height, so that nothing moves below the pointer. */
	.shown {
		min-height: 34px;
	}
	.wrong .hint {
		color: var(--bad);
	}
	.small {
		min-height: 32px;
		min-width: 32px;
		padding: 0 8px;
		border-radius: 8px;
	}
	@media (max-width: 540px) {
		.fold {
			margin-left: 40px;
			padding: 8px;
		}
		.hint {
			margin-left: 56px;
		}
	}
</style>
