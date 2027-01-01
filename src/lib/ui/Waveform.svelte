<!--
	A picture of a recorded sound. Two dots choose the part that plays. A press moves the nearest dot,
	and a line shows where the sound is now. The blue bars are as high as the sound is loud, and the
	bars behind them are the sound without its form.
-->
<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import type { Line } from '#lib/patch/patch.js';
	import { parseLine, valuesOf } from '#lib/recipe/line.js';
	import { sampleOf } from '#lib/recipe/samples.js';
	import { heightAt, isInside, partOf, valueOfBar, type Shape } from '#lib/sound/form.js';
	import { shapeOf } from '#lib/sound/sounds.js';
	import { envelopeTimes, SAMPLE_ENVELOPE } from '#lib/sound/machine.js';
	import { onFrame } from './frame.ts';
	import type { Stage } from './stage.svelte.ts';
	import { moved, nearest, placeNow, type Edge } from './wave.ts';

	interface Props {
		stage: Stage;
		line: Line;
		/** Only the picture, for the front of a machine. */
		plain?: boolean;
	}
	let { stage, line, plain = false }: Props = $props();

	const WIDTH = 420;
	const SIDE = 24;
	const HIGH = 40;
	const DOTS = 104;
	const SPAN = WIDTH - 2 * SIDE;
	const values = $derived(valuesOf({ ...parseLine(line.text), settings: line.settings }));
	const part = $derived(partOf(values));
	const xOf = (value: number) => SIDE + (value / 10) * SPAN;
	const edges: Edge[] = ['place', 'end'];
	const names: Record<Edge, () => string> = { place: m.sample_start, end: m.sample_end };
	/** The names go away from each other, but stay inside the picture. */
	const atLeft = (edge: Edge) => (edge === 'place' ? part.place > 2 : part.end > 8.5);

	let svg = $state<SVGSVGElement>();
	let shape = $state.raw<Shape | null>(null);
	$effect(() => {
		const name = sampleOf(parseLine(line.text).sample);
		let old = false;
		shape = null;
		shapeOf(name).then(
			(next) => {
				if (!old) shape = next;
			},
			// The sound itself tells when it cannot load.
			() => {}
		);
		return () => (old = true);
	});
	/** One bar for each part of the sound. Backwards, the picture turns, so that it still goes from left to right. */
	const bars = $derived(
		(values.reverse ? (shape?.peaks ?? []).slice().reverse() : (shape?.peaks ?? [])).map(
			(height, i, { length }) => ({ value: valueOfBar(i, length), height })
		)
	);
	/** The part that plays, as loud as the person hears it. */
	const heard = $derived.by(() => {
		return bars
			.filter(({ value }) => isInside(part, value))
			.map(({ value, height }) => {
				const place = (value - part.place) / (part.end - part.place);
				return { value, height: height * heightAt(values.form, place) };
			});
	});
	const pathOf = (some: typeof bars) =>
		some
			.map(({ value, height }) => {
				const half = Math.max(1, Math.min(1, height) * HIGH);
				return `M${xOf(value)} ${46 - half}v${2 * half}`;
			})
			.join('');

	function set(edge: Edge, value: number) {
		const next = moved(part, edge, value);
		if (next === part[edge]) return;
		stage.editor.setSetting(line, edge, next);
	}

	let held = $state<Edge | null>(null);
	function follow(event: PointerEvent, first = false) {
		const { left, width } = svg!.getBoundingClientRect();
		const value = ((((event.clientX - left) / width) * WIDTH - SIDE) / SPAN) * 10;
		if (first) held = nearest(part, value);
		if (held) set(held, value);
	}
	function down(event: PointerEvent) {
		if (event.button) return;
		// The keys of a keyboard keep the focus.
		event.preventDefault();
		svg!.setPointerCapture(event.pointerId);
		follow(event, true);
	}
	/** The person hears the new part at once. */
	function up() {
		if (held) stage.player.poke(line.id);
		held = null;
	}
	function keydown(edge: Edge, event: KeyboardEvent) {
		const step = {
			ArrowRight: 0.1,
			ArrowUp: 0.1,
			ArrowLeft: -0.1,
			ArrowDown: -0.1,
			PageUp: 1,
			PageDown: -1
		}[event.key];
		if (!step) return;
		event.preventDefault();
		set(edge, part[edge] + step);
	}

	/** The places that play now. */
	let points = $state.raw<{ id: number; value: number }[]>([]);
	$effect(() => {
		const own = line.id;
		const { player } = stage;
		const voices = new Map<number, { time: number; speed: number; end: number | null }>();
		const started = (node: string, id: number, time: number, speed: number) => {
			if (node === own) voices.set(id, { end: null, ...voices.get(id), time, speed });
		};
		const ended = (node: string, id: number, _: number, end: number | null) => {
			const voice = voices.get(id);
			if (node === own && voice) voice.end = end;
		};
		player.sampleListeners.add(started);
		player.voiceListeners.add(ended);
		const stop = onFrame((still) => {
			if (!voices.size && !points.length) return;
			const now = performance.now();
			const { fade } = envelopeTimes(SAMPLE_ENVELOPE);
			points = [...voices].flatMap(([id, { time, speed, end }]) => {
				const played = (now - time) / 1000;
				const value = shape && placeNow(part, played * speed, shape.length);
				const silent = end !== null && now > end + fade * 1000;
				if (silent || (value === null && played > 0)) voices.delete(id);
				return value === null || silent || still ? [] : [{ id, value }];
			});
		});
		return () => {
			player.sampleListeners.delete(started);
			player.voiceListeners.delete(ended);
			stop();
		};
	});
</script>

{#snippet picture()}
	<rect
		class="part"
		x={xOf(part.place)}
		y="2"
		width={xOf(part.end) - xOf(part.place)}
		height="88"
	/>
	<path class="wave away" d={pathOf(bars)} />
	<path class="wave" d={pathOf(heard)} data-heard />
	{#each points as { id, value } (id)}
		<path class="now" d="M{xOf(value)} 2v88" data-now />
	{/each}
{/snippet}

{#if plain}
	<svg viewBox="{SIDE} 0 {SPAN} 92" aria-hidden="true">{@render picture()}</svg>
{:else}
	<!-- The dots are the controls. A press beside them is only a shorter way. -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<svg
		bind:this={svg}
		viewBox="0 0 {WIDTH} 124"
		class={['whole', { held }]}
		data-waveform={shape ? 'ready' : 'loading'}
		onpointerdown={down}
		onpointermove={(event) => held && follow(event)}
		onpointerup={up}
		onpointercancel={() => (held = null)}
	>
		{@render picture()}
		{#each edges as edge (edge)}
			<text
				x={xOf(part[edge]) + (atLeft(edge) ? -18 : 18)}
				y={DOTS + 5}
				text-anchor={atLeft(edge) ? 'end' : 'start'}
			>
				{names[edge]()}
			</text>
			<g
				role="slider"
				tabindex="0"
				aria-label={names[edge]()}
				aria-valuemin="0"
				aria-valuemax="10"
				aria-valuenow={part[edge]}
				onkeydown={(event) => keydown(edge, event)}
			>
				<path class="line" d="M{xOf(part[edge])} 2V{DOTS}" />
				<circle class="grab" cx={xOf(part[edge])} cy={DOTS} r="20" />
				<circle class="dot" cx={xOf(part[edge])} cy={DOTS} r="11" />
			</g>
		{/each}
	</svg>
{/if}

<style>
	svg {
		display: block;
		width: 100%;
		max-width: 520px;
	}
	.whole {
		overflow: visible;
		cursor: pointer;
		touch-action: none;
	}
	.held {
		cursor: grabbing;
	}
	.part {
		fill: var(--sound-pale);
	}
	.wave {
		stroke: var(--sound);
		stroke-width: 2;
	}
	.away {
		stroke: var(--line);
	}
	.now {
		stroke: var(--ink);
		stroke-width: 3;
	}
	.line {
		stroke: var(--ink);
		stroke-width: 2;
	}
	g {
		cursor: grab;
		outline: none;
	}
	.grab {
		fill: transparent;
	}
	g:focus-visible .grab {
		stroke: var(--sound);
		stroke-width: 4;
	}
	.dot {
		fill: var(--card);
		stroke: var(--ink);
		stroke-width: 3;
	}
	g:focus .dot {
		fill: var(--active);
	}
	text {
		font: 600 var(--text-small) var(--font);
		fill: var(--ink);
	}
</style>
