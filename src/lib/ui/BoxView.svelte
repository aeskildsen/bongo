<script lang="ts">
	import { boxName } from '#lib/patch/names.js';
	import Alert from '@lucide/svelte/icons/triangle-alert';
	import Code from '@lucide/svelte/icons/code-xml';
	import Minus from '@lucide/svelte/icons/minus';
	import Plus from '@lucide/svelte/icons/plus';
	import Pointer from '@lucide/svelte/icons/pointer';
	import Trash from '@lucide/svelte/icons/trash';
	import { m } from '#lib/paraglide/messages.js';
	import type { Box } from '#lib/patch/patch.js';
	import { parseLine, within, withNumber, writeBeats } from '#lib/recipe/line.js';
	import { inputOf } from '#lib/recipe/recipe.js';
	import { findWord, WORDS } from '#lib/recipe/words.js';
	import BeatRow from './BeatRow.svelte';
	import EchoEditor from './EchoEditor.svelte';
	import DrumPad from './DrumPad.svelte';
	import { drumOf } from './faces.ts';
	import { iconFor } from './icons.ts';
	import Pendulum from './Pendulum.svelte';
	import StepBars from './StepBars.svelte';
	import BoxFrame from './BoxFrame.svelte';
	import Keyboard from './Keyboard.svelte';
	import Slider from './Slider.svelte';
	import { splash } from './splash.ts';
	import type { Stage } from './stage.svelte.ts';

	interface Props {
		stage: Stage;
		box: Box;
		toCanvas: (event: PointerEvent) => { x: number; y: number };
		/** The first keyboard gets the focus when the page opens. */
		first: boolean;
	}
	let { stage, box, toCanvas, first }: Props = $props();

	const MOST_SLIDERS = 5;
	const [OCTAVES] = WORDS.keys.numbers;
	const editor = $derived(stage.editor);
	/** The numbers of the first lines are sliders on the front of the box. */
	const sliders = $derived(
		box.lines
			.flatMap((line) => {
				const { word, numbers } = parseLine(line.text);
				// These two have their own controls.
				if (word === 'keys' || word === 'echo') return [];
				const known = findWord(word);
				return (known?.numbers ?? []).map((param, index) => ({
					line,
					flow: known!.gives,
					param,
					index,
					label:
						param.name === 'lowest'
							? m.lowest({ word })
							: param.name === 'highest'
								? m.highest({ word })
								: word,
					value: within(param, numbers[index])
				}));
			})
			.slice(0, MOST_SLIDERS)
	);
	const opened = $derived(stage.opened === box.id);
	const drum = $derived(drumOf(box));
	const lineWith = (word: string) => box.lines.find((line) => parseLine(line.text).word === word);
	const keysLine = $derived(lineWith('keys'));
	const metro = $derived(lineWith('metro'));
	const hints = $derived(editor.graph.recipes.get(box.id)?.hints);
	/** The bars show notes that a person can hear, so a row without effect has no bars. */
	const steps = $derived(
		box.lines.find(
			({ id, text }) => parseLine(text).word === 'steps' && hints?.get(id)?.kind !== 'replaced'
		)
	);
	/** A closed box shows the lines that it cannot read, so that a person finds them. */
	const wrong = $derived(
		opened ? [] : box.lines.filter(({ id }) => hints?.get(id)?.kind === 'unknown-word')
	);
	const beat = $derived(lineWith('beat'));
	const echo = $derived(lineWith('echo'));

	function remove() {
		const name = boxName(box);
		if (opened) stage.opened = null;
		editor.removeBox(box.id);
		stage.say(m.box_removed({ name }));
		document.querySelector<HTMLElement>('[data-undo]')?.focus();
	}
</script>

<BoxFrame {stage} id={box.id} place={box} {toCanvas} icon={iconFor(box)}>
	{#snippet tools()}
		{#if keysLine}
			<!-- A press here does not take the focus from the keys, so the letters continue to play. -->
			<button
				type="button"
				class="icon"
				aria-label={m.octave_down()}
				title={m.octave_down()}
				disabled={stage.octaveOf(keysLine) <= OCTAVES.min}
				onmousedown={(event) => event.preventDefault()}
				onclick={() => stage.shiftOctave(keysLine, -1)}
			>
				<Minus aria-hidden="true" />
			</button>
			<button
				type="button"
				class="icon"
				aria-label={m.octave_up()}
				title={m.octave_up()}
				disabled={stage.octaveOf(keysLine) >= OCTAVES.max}
				onmousedown={(event) => event.preventDefault()}
				onclick={() => stage.shiftOctave(keysLine, 1)}
			>
				<Plus aria-hidden="true" />
			</button>
		{/if}
		{#if editor.takes(box.id).includes('notes') && !drum}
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
		<button
			type="button"
			class={['icon', { opened }]}
			aria-label={m.open_box({ name: boxName(box) })}
			title={m.open_box({ name: boxName(box) })}
			aria-expanded={opened}
			data-open={box.id}
			onclick={() => (stage.opened = opened ? null : box.id)}
		>
			<Code aria-hidden="true" />
		</button>
		<button
			type="button"
			class="icon"
			aria-label={m.remove_box({ name: boxName(box) })}
			title={m.remove_box({ name: boxName(box) })}
			onclick={remove}
		>
			<Trash aria-hidden="true" />
		</button>
	{/snippet}
	{#if keysLine}<div in:splash><Keyboard {stage} line={keysLine} {first} /></div>{/if}
	{#if metro && !beat}<div in:splash><Pendulum player={stage.player} line={metro.id} /></div>{/if}
	{#if beat}<div in:splash><BeatRow {stage} line={beat} /></div>{/if}
	{#if echo}<div in:splash><EchoEditor {editor} line={echo} /></div>{/if}
	{#if steps}<div in:splash><StepBars player={stage.player} line={steps} /></div>{/if}
	{#if drum}<div in:splash><DrumPad player={stage.player} {box} {drum} /></div>{/if}
	{#each wrong as { id, text } (id)}
		<button
			type="button"
			class="wrong"
			aria-label={m.wrong_line({ text })}
			onclick={() => (stage.opened = box.id)}
		>
			<Alert size={20} aria-hidden="true" />{text}
		</button>
	{/each}
	{#each sliders as { line, param, index, label, value, flow } (`${line.id}:${index}`)}
		<div in:splash>
			<Slider
				{label}
				lang="en"
				{flow}
				range={param}
				{value}
				shown={param.name === 'beats' ? writeBeats(value) : undefined}
				change={(next) =>
					editor.change(`number:${line.id}:${index}`, () => {
						const written = param.name === 'beats' ? writeBeats(next) : next;
						line.text = withNumber(line.text, index, written);
					})}
			/>
		</div>
	{/each}
	{#if editor.gives(box.id) === 'sound'}
		<div in:splash>
			<Slider
				strong
				label={m.volume()}
				range={{ min: 0, max: 10, step: 0.5 }}
				value={box.volume}
				change={(next) => editor.change(`volume:${box.id}`, () => (box.volume = next))}
			/>
		</div>
	{/if}
</BoxFrame>

<style>
	.opened {
		border-color: var(--ink);
	}
	.wrong {
		width: 100%;
		justify-content: start;
		color: var(--bad);
		border-color: var(--bad);
		background: var(--card);
		overflow-wrap: anywhere;
		text-align: left;
	}
</style>
