<!-- Three dots change the attack, the sustain and the release of a sound. Move a dot, or use the arrow keys. -->
<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import type { Player } from '#lib/sound/player.svelte.js';
	import { drawEnvelope, playheadAt, valueAt, type Handle } from './envelope.ts';
	import { onFrame } from './frame.ts';
	import type { Point } from './geometry.ts';

	interface Props {
		player: Player;
		/** The line with the sound. */
		line: string;
		settings: Record<string, number>;
		change: (name: string, value: number) => void;
	}
	let { player, line, settings, change }: Props = $props();

	const WIDTH = 420;
	const HEIGHT = 160;
	const EDGE = 24;
	/** A sound that never ends must be loud enough to hear. */
	const HEARD = 7;
	const shape = $derived(drawEnvelope(settings, WIDTH, HEIGHT, EDGE));
	const names: Record<Handle, () => string> = { start: m.attack, stay: m.sustain, fade: m.release };
	const handles = $derived((['start', 'stay', 'fade'] as Handle[]).filter(isShown));
	let svg: SVGSVGElement;

	/** The sounds that play now, and the point of each of them on the curve. */
	let points = $state.raw<(Point & { id: number })[]>([]);
	$effect(() => {
		const voices = new Map<number, { start: number; end: number | null }>();
		const own = line;
		const listener = (node: string, id: number, start: number, end: number | null) => {
			if (node === own) voices.set(id, { start, end });
		};
		player.voiceListeners.add(listener);
		const stop = onFrame((still) => {
			if (!voices.size && !points.length) return;
			const now = performance.now();
			points = [...voices].flatMap(([id, { start, end }]) => {
				const ended = end === null ? null : (now - end) / 1000;
				const played = (now - start) / 1000;
				const point = playheadAt(settings, played, ended, WIDTH, HEIGHT, EDGE);
				if (!point && played > 0) voices.delete(id);
				return point && !still ? [{ id, ...point }] : [];
			});
		});
		return () => {
			player.voiceListeners.delete(listener);
			stop();
		};
	});

	function isShown(handle: Handle) {
		return handle !== 'fade' || !settings.never;
	}
	function labelPlace(handle: Handle) {
		const { x, y } = shape.handles[handle];
		if (handle === 'stay') return { x, y: y < 60 ? y + 36 : y - 22 };
		// A loud sustain puts the curve beside the dot, so the text goes below it.
		if (handle === 'start') return { x: x + 18, y: settings.stay > 8 ? y + 28 : y + 5 };
		return { x, y: y + 34 };
	}
	function move(handle: Handle, event: PointerEvent) {
		const { left, top, width } = svg.getBoundingClientRect();
		const scale = WIDTH / width;
		const point = { x: (event.clientX - left) * scale, y: (event.clientY - top) * scale };
		change(handle, valueAt(handle, point, settings, WIDTH, HEIGHT, EDGE));
	}
	function keydown(handle: Handle, event: KeyboardEvent) {
		const step = { ArrowRight: 0.5, ArrowUp: 0.5, ArrowLeft: -0.5, ArrowDown: -0.5 }[event.key];
		if (!step) return;
		event.preventDefault();
		change(handle, Math.max(0, Math.min(10, settings[handle] + step)));
	}
	function setNever(never: boolean) {
		if (never && settings.stay === 0) change('stay', HEARD);
		change('never', never ? 1 : 0);
	}
</script>

<svg bind:this={svg} viewBox="0 0 {WIDTH} {HEIGHT + 20}">
	<path class="floor" d="M{EDGE} {HEIGHT - EDGE}H{WIDTH - EDGE}" />
	<path class="fill" d="{shape.path}V{HEIGHT - EDGE}H{EDGE}Z" />
	<path class="curve" d={shape.path} />
	{#each points as { id, x, y } (id)}
		<path class="now" d="M{x} {HEIGHT - EDGE}V{y}" />
		<circle class="playhead" cx={x} cy={y} r="7" data-playhead />
	{/each}
	{#each handles as handle (handle)}
		<text
			x={labelPlace(handle).x}
			y={labelPlace(handle).y}
			text-anchor={handle === 'start' ? 'start' : 'middle'}
		>
			{names[handle]()}
		</text>
		<g
			role="slider"
			tabindex="0"
			aria-label={names[handle]()}
			aria-valuemin="0"
			aria-valuemax="10"
			aria-valuenow={settings[handle]}
			onkeydown={(event) => keydown(handle, event)}
			onpointerdown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
			onpointermove={(event) =>
				event.currentTarget.hasPointerCapture(event.pointerId) && move(handle, event)}
		>
			<circle class="grab" cx={shape.handles[handle].x} cy={shape.handles[handle].y} r="24" />
			<circle class="dot" cx={shape.handles[handle].x} cy={shape.handles[handle].y} r="11" />
		</g>
	{/each}
</svg>
<label>
	<input
		type="checkbox"
		class="sound"
		checked={settings.never === 1}
		onchange={(event) => setNever(event.currentTarget.checked)}
	/>
	{m.never()}
</label>

<style>
	svg {
		display: block;
		width: 100%;
		max-width: 520px;
		overflow: visible;
	}
	.floor {
		stroke: var(--line);
		stroke-width: 2;
	}
	.fill {
		fill: var(--sound-pale);
	}
	.curve {
		fill: none;
		stroke: var(--sound);
		stroke-width: 4;
		stroke-linejoin: round;
	}
	.now {
		stroke: var(--sound);
		stroke-width: 3;
		opacity: 0.5;
	}
	.playhead {
		fill: var(--sound);
		stroke: var(--card);
		stroke-width: 3;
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
	label {
		display: inline-flex;
		align-items: center;
		gap: var(--space-3);
		min-height: var(--press);
	}
</style>
