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
	import { NOT_SHARED } from '#lib/patch/share.js';
	import { sampleOf } from '#lib/recipe/samples.js';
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
	import IconButton from './IconButton.svelte';
	import SoundName from './SoundName.svelte';
	import Slider from './Slider.svelte';
	import VolumeSlider from './VolumeSlider.svelte';
	import Waveform from './Waveform.svelte';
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
		opened ? [] : box.lines.filter(({ id }) => /^unknown/.test(hints?.get(id)?.kind ?? ''))
	);
	const beat = $derived(lineWith('beat'));
	const sample = $derived(lineWith('sample'));
	const echo = $derived(lineWith('echo'));

	function remove() {
		stage.remove(box.id);
		document.querySelector<HTMLElement>('[data-undo]')?.focus();
	}
</script>

<BoxFrame {stage} id={box.id} place={box} {toCanvas} icon={iconFor(box)}>
	{#snippet tools()}
		{#if keysLine}
			<!-- A press here does not take the focus from the keys, so the letters continue to play. -->
			<IconButton
				icon={Minus}
				label={m.octave_down()}
				disabled={stage.octaveOf(keysLine) <= OCTAVES.min}
				onmousedown={(event) => event.preventDefault()}
				onclick={() => stage.shiftOctave(keysLine, -1)}
			/>
			<IconButton
				icon={Plus}
				label={m.octave_up()}
				disabled={stage.octaveOf(keysLine) >= OCTAVES.max}
				onmousedown={(event) => event.preventDefault()}
				onclick={() => stage.shiftOctave(keysLine, 1)}
			/>
		{/if}
		{#if editor.takes(box.id).includes('notes') && !drum}
			<IconButton
				icon={Pointer}
				label={m.poke({ name: boxName(box) })}
				onclick={() => stage.player.poke(inputOf(box.id, 'notes'))}
			/>
		{/if}
		<IconButton
			icon={Code}
			label={m.open_box({ name: boxName(box) })}
			class={{ chosen: opened }}
			aria-expanded={opened}
			data-open={box.id}
			onclick={() => (stage.opened = opened ? null : box.id)}
		/>
		<IconButton icon={Trash} label={m.remove_box({ name: boxName(box) })} onclick={remove} />
	{/snippet}
	{#if keysLine}<div in:splash><Keyboard {stage} line={keysLine} {first} /></div>{/if}
	{#if metro && !beat}<div in:splash><Pendulum player={stage.player} line={metro.id} /></div>{/if}
	{#if beat}<div in:splash><BeatRow {stage} line={beat} /></div>{/if}
	{#if echo}<div in:splash><EchoEditor {editor} line={echo} /></div>{/if}
	{#if steps}<div in:splash><StepBars player={stage.player} line={steps} /></div>{/if}
	{#if sample}
		<div in:splash class="sample">
			<div data-sample>
				{#if parseLine(sample.text).sample === NOT_SHARED}{m.share_lost()}
				{:else}<SoundName name={sampleOf(parseLine(sample.text).sample)} />{/if}
			</div>
			<Waveform {stage} line={sample} plain />
		</div>
	{/if}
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
			<VolumeSlider
				out
				value={box.volume}
				change={(next) => editor.change(`volume:${box.id}`, () => (box.volume = next))}
			/>
		</div>
	{/if}
</BoxFrame>

<style>
	.sample {
		display: grid;
		gap: var(--space-1);
	}
	.wrong {
		--face: var(--card);
		--face-hover: var(--card);
		width: 100%;
		justify-content: start;
		color: var(--bad);
		border-color: var(--bad);
		overflow-wrap: anywhere;
		text-align: left;
	}
</style>
