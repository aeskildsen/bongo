<!--
	The echoes of an "echo" line on a line of time. The dark bar is the sound itself.
	Move a dot to move an echo. Click an empty place to add one. The buttons do the same.
-->
<script lang="ts">
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash from '@lucide/svelte/icons/trash';
	import { m } from '#lib/paraglide/messages.js';
	import type { Editor } from '#lib/patch/editor.svelte.js';
	import type { Line } from '#lib/patch/patch.js';
	import { parseLine, spliceNumbers, valuesOf, within, writeBeats } from '#lib/recipe/line.js';
	import { WORDS } from '#lib/recipe/words.js';

	let { editor, line }: { editor: Editor; line: Line } = $props();

	const WIDTH = 268;
	const HEIGHT = 96;
	const EDGE = 16;
	const FLOOR = HEIGHT - 8;
	const TALL = FLOOR - 18;
	const MOST_ECHOES = 8;
	const STEP = 1 / 8;
	const [range] = WORDS.echo.numbers;

	const parsed = $derived(parseLine(line.text));
	const feedback = $derived(valuesOf({ ...parsed, settings: line.settings }).feedback);
	/** The place of each echo in the text, and its time. Without a number there is one echo. */
	const taps = $derived.by(() => {
		const found = parsed.numbers
			.map((value, index) => ({ value, index }))
			.filter(({ value }) => value !== null)
			.slice(0, MOST_ECHOES)
			.map(({ value, index }) => ({ index, beats: within(range, value) }));
		return found.length ? found : [{ index: 0, beats: range.start }];
	});
	const span = $derived(taps.some(({ beats }) => beats > 2) ? 4 : 2);
	const placeOf = (beats: number) => EDGE + (beats / span) * (WIDTH - 2 * EDGE);

	/** Each echo has its own echoes, and each of them is weaker. */
	const repeats = $derived(
		taps.flatMap(({ beats }) => {
			const all: { x: number; tall: number }[] = [];
			const keep = 0.15 + feedback * 0.08;
			for (let i = 2; i * beats <= span && keep ** (i - 1) > 0.05; i++) {
				all.push({ x: placeOf(i * beats), tall: TALL * 0.8 * keep ** (i - 1) });
			}
			return all;
		})
	);

	let chosen = $state(0);
	const selected = $derived(Math.min(chosen, taps.length - 1));
	let svg: SVGSVGElement;
	let moves = 0;

	function beatsAt(event: MouseEvent) {
		const { left, width } = svg.getBoundingClientRect();
		const x = ((event.clientX - left) / width) * WIDTH;
		return ((x - EDGE) / (WIDTH - 2 * EDGE)) * span;
	}
	function put(tap: number, beats: number) {
		const near = within(range, Math.round(Math.min(span, beats) / STEP) * STEP);
		write(tap, near);
	}
	function write(tap: number, beats: number) {
		if (beats === taps[tap].beats) return;
		editor.change(`tap:${line.id}:${tap}:${moves}`, () => {
			line.text = spliceNumbers(line.text, taps[tap].index, 1, writeBeats(beats));
		});
	}
	const step = (tap: number, by: number) => write(tap, within(range, taps[tap].beats + by * STEP));

	function add(beats: number) {
		if (taps.length >= MOST_ECHOES) return;
		const near = within(range, Math.round(beats / STEP) * STEP);
		const end = parsed.numbers.length;
		// The echo that was not in the text must be in it now, or it goes away.
		const all = end ? [near] : [taps[0].beats, near];
		editor.change(`add-tap:${line.id}:${++moves}`, () => {
			line.text = spliceNumbers(line.text, end, 0, ...all.map(writeBeats));
		});
		chosen = taps.length - 1;
	}
	/** The first free quarter of a beat after the last echo. */
	function addNext() {
		const last = Math.max(...taps.map(({ beats }) => beats));
		let beats = last + 0.25 <= range.max ? last + 0.25 : range.min;
		while (taps.some((tap) => tap.beats === beats)) beats += STEP;
		add(beats);
	}
	function remove(tap: number) {
		if (taps.length < 2) return;
		editor.change(`remove-tap:${line.id}:${++moves}`, () => {
			line.text = spliceNumbers(line.text, taps[tap].index, 1);
		});
		chosen = Math.max(0, tap - 1);
	}
	function keydown(tap: number, event: KeyboardEvent) {
		const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
		if (by) step(tap, by);
		else if (event.key === 'Delete' || event.key === 'Backspace') {
			remove(tap);
			svg.querySelectorAll<SVGGElement>('[role=slider]')[selected]?.focus();
		} else return;
		event.preventDefault();
	}
	function click(event: MouseEvent) {
		if (!(event.target as Element).closest('[role=slider]')) add(beatsAt(event));
	}
</script>

<div role="group" aria-label={m.echoes()}>
	<!-- The button with the plus does the same as a click here. -->
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<svg data-control bind:this={svg} viewBox="0 0 {WIDTH} {HEIGHT}" onclick={click}>
		<rect width={WIDTH} height={HEIGHT} rx="8" />
		{#each Array(span * 4 + 1).keys() as i (i)}
			<path
				class={['time', { beat: i % 4 === 0 }]}
				d="M{placeOf(i / 4)} {FLOOR}v{i % 4 ? -10 : -TALL}"
			/>
		{/each}
		{#each repeats as { x, tall }, i (i)}<path class="repeat" d="M{x} {FLOOR}v{-tall}" />{/each}
		<path class="itself" d="M{EDGE} {FLOOR}v{-TALL}" />
		{#each taps as { beats }, tap (tap)}
			<g
				role="slider"
				tabindex="0"
				class={{ selected: tap === selected }}
				aria-label={m.tap({ number: tap + 1 })}
				aria-valuemin={range.min}
				aria-valuemax={range.max}
				aria-valuenow={beats}
				aria-valuetext={writeBeats(beats)}
				onfocus={() => (chosen = tap)}
				onkeydown={(event) => keydown(tap, event)}
				onpointerdown={(event) => {
					chosen = tap;
					moves++;
					event.currentTarget.setPointerCapture(event.pointerId);
				}}
				onpointermove={(event) =>
					event.currentTarget.hasPointerCapture(event.pointerId) && put(tap, beatsAt(event))}
			>
				<path class="echo" d="M{placeOf(beats)} {FLOOR}v{-TALL * 0.8}" />
				<circle class="grab" cx={placeOf(beats)} cy={FLOOR - TALL * 0.8} r="15" />
				<circle class="dot" cx={placeOf(beats)} cy={FLOOR - TALL * 0.8} r="9" />
			</g>
		{/each}
	</svg>
	<div class="tools">
		<button
			type="button"
			class="icon"
			aria-label={m.earlier({ number: selected + 1 })}
			title={m.earlier({ number: selected + 1 })}
			disabled={taps[selected].beats <= range.min}
			onclick={() => step(selected, -1)}
		>
			<ArrowLeft aria-hidden="true" />
		</button>
		<button
			type="button"
			class="icon"
			aria-label={m.later({ number: selected + 1 })}
			title={m.later({ number: selected + 1 })}
			disabled={taps[selected].beats >= range.max}
			onclick={() => step(selected, 1)}
		>
			<ArrowRight aria-hidden="true" />
		</button>
		<button
			type="button"
			class="icon"
			aria-label={m.remove_tap({ number: selected + 1 })}
			title={m.remove_tap({ number: selected + 1 })}
			disabled={taps.length < 2}
			onclick={() => remove(selected)}
		>
			<Trash aria-hidden="true" />
		</button>
		<button
			type="button"
			class="icon"
			aria-label={m.add_tap()}
			title={m.add_tap()}
			disabled={taps.length >= MOST_ECHOES}
			onclick={addNext}
		>
			<Plus aria-hidden="true" />
		</button>
	</div>
</div>

<style>
	svg {
		display: block;
		width: 100%;
		max-width: 520px;
		cursor: copy;
	}
	rect {
		fill: var(--paper);
	}
	path {
		fill: none;
		stroke-linecap: round;
	}
	.time {
		stroke: #b9bcae;
		stroke-width: 1.5;
	}
	.beat {
		stroke: var(--line);
	}
	.itself {
		stroke: var(--ink);
		stroke-width: 8;
	}
	.repeat {
		stroke: #8fb2e6;
		stroke-width: 4;
	}
	.echo {
		stroke: var(--sound);
		stroke-width: 6;
	}
	g {
		cursor: grab;
		touch-action: none;
		outline: none;
	}
	.grab {
		fill: transparent;
	}
	g:focus-visible .grab {
		stroke: var(--sound);
		stroke-width: 3;
	}
	.dot {
		fill: var(--card);
		stroke: var(--ink);
		stroke-width: 3;
	}
	.selected .dot {
		fill: var(--active);
	}
	.tools {
		display: flex;
		gap: 6px;
		margin: 6px 0;
	}
	.tools button:last-child {
		margin-left: auto;
	}
</style>
