<!-- The cables. A sound cable has the shape of its sound. A note cable has a dot for each note. -->
<script lang="ts">
	import Trash from '@lucide/svelte/icons/trash';
	import { m } from '#lib/paraglide/messages.js';
	import { SPEAKER } from '#lib/patch/patch.js';
	import { outputOf } from '#lib/recipe/recipe.js';
	import { onFrame } from './frame.ts';
	import {
		cablePath,
		cablePoint,
		inputPoint,
		outputPoint,
		wavePath,
		type Point
	} from './geometry.ts';
	import { once } from './press.ts';
	import type { Stage } from './stage.svelte.ts';

	let { stage }: { stage: Stage } = $props();

	const DOT_TIME = 260;
	const editor = $derived(stage.editor);
	let hovered = $state<string | null>(null);

	const rect = (id: string) => {
		const place = id === SPEAKER ? editor.patch.speaker : editor.box(id)!;
		return { x: place.x, y: place.y, height: stage.heights[id] ?? 200 };
	};
	/** The button is in the middle of its cable. A short cable has it at the side, away from the sockets. */
	const SHORT = 110;
	function buttonPlace(start: Point, end: Point): Point {
		const { x, y } = cablePoint(start, end, 0.5);
		return Math.hypot(end.x - start.x, end.y - start.y) < SHORT ? { x: x + 46, y } : { x, y };
	}
	/** The pointer needs a moment to go from the cable to its button. */
	let leaving: ReturnType<typeof setTimeout> | undefined;
	function enter(key: string) {
		clearTimeout(leaving);
		hovered = key;
	}
	function leave() {
		clearTimeout(leaving);
		leaving = setTimeout(() => (hovered = null), 400);
	}
	const cables = $derived(
		editor.patch.cables.map(({ from, to }) => {
			const flow = editor.gives(from);
			const fits = editor.fits(from, to);
			const target = rect(to);
			const start = outputPoint(rect(from));
			// A loose cable ends in the air above its old box.
			const end = fits
				? inputPoint(target, editor.takes(to).indexOf(flow!))
				: { x: target.x + 200, y: target.y - 34 };
			return {
				key: `${from}>${to}`,
				from,
				to,
				flow,
				fits,
				start,
				end,
				button: buttonPlace(start, end)
			};
		})
	);
	const pulled = $derived.by(() => {
		if (!stage.end) return null;
		const { box, side, flow } = stage.end;
		// After a click on a socket, the cable follows the pointer to the next click.
		const pointer = stage.end.pointer ?? stage.pointer;
		if (!pointer) return null;
		const port =
			side === 'out'
				? outputPoint(rect(box))
				: inputPoint(rect(box), editor.takes(box).indexOf(flow));
		return { flow, path: side === 'out' ? cablePath(port, pointer) : cablePath(pointer, port) };
	});

	const names = (cable: { from: string; to: string }) => ({
		from: editor.nameOf(cable.from),
		to: editor.nameOf(cable.to)
	});
	const label = (cable: { from: string; to: string; fits: boolean }) =>
		(cable.fits ? '' : `${m.cable_loose(names(cable))} `) + m.remove_cable(names(cable));

	// Tell the person once when a cable comes loose.
	let looseBefore: string[] | null = null;
	let told: { key: string; text: string; timer: ReturnType<typeof setTimeout> } | null = null;
	$effect(() => {
		const loose = cables.filter(({ fits }) => !fits);
		const news = looseBefore && loose.find(({ key }) => !looseBefore!.includes(key));
		looseBefore = loose.map(({ key }) => key);
		// A person who changes a word often makes the cable fit again at once.
		if (told && !loose.some(({ key }) => key === told!.key)) {
			clearTimeout(told.timer);
			if (stage.message === told.text) stage.message = '';
			told = null;
		}
		if (!news) return;
		clearTimeout(told?.timer);
		const text = m.cable_loose(names(news));
		told = { key: news.key, text, timer: setTimeout(() => stage.say(text), 700) };
	});

	/** The dots that are on their way, with the time when each of them started. */
	let dots = $state.raw<{ id: number; node: string; time: number }[]>([]);
	let places = $state.raw<{ id: string; x: number; y: number }[]>([]);
	let count = 0;
	function sendDot(node: string, delay: number) {
		if (!cables.some((cable) => cable.flow === 'notes' && outputOf(cable.from) === node)) return;
		if (dots.length < 60) dots = [...dots, { id: count++, node, time: performance.now() + delay }];
	}

	function animate(svg: SVGSVGElement) {
		stage.player.noteListeners.add(sendDot);
		const stop = onFrame((still) => {
			const now = performance.now();
			for (const cable of cables) {
				if (cable.flow !== 'sound' || !cable.fits) continue;
				const path = svg.querySelector(`[data-cable="${cable.key}"]`);
				const wave = still ? null : stage.player.wave(outputOf(cable.from));
				path?.setAttribute(
					'd',
					wave ? wavePath(cable.start, cable.end, wave) : cablePath(cable.start, cable.end)
				);
			}
			if (!dots.length && !places.length) return;
			dots = dots.filter(({ time }) => now < time + DOT_TIME);
			places = still ? [] : dots.filter(({ time }) => now >= time).flatMap(dotPlaces(now));
		});
		return () => {
			stage.player.noteListeners.delete(sendDot);
			stop();
		};
	}
	const dotPlaces =
		(now: number) =>
		(dot: { id: number; node: string; time: number }): (Point & { id: string })[] =>
			cables
				.filter((cable) => cable.fits && outputOf(cable.from) === dot.node)
				.map((cable) => ({
					id: `${dot.id}:${cable.key}`,
					...cablePoint(cable.start, cable.end, (now - dot.time) / DOT_TIME)
				}));

	function remove(cable: { from: string; to: string }) {
		editor.disconnect(cable.from, cable.to);
		document.querySelector<HTMLElement>('[data-undo]')?.focus();
	}
	const focusButton = (key: string) =>
		document.querySelector<HTMLElement>(`[data-remove="${key}"]`)?.focus();
</script>

<svg {@attach animate} aria-hidden="true">
	{#each cables as cable (cable.key)}
		<path
			class={['cable', cable.fits ? cable.flow : 'loose']}
			d={cablePath(cable.start, cable.end)}
			data-cable={cable.key}
		/>
		<!-- The button of the cable does the same for the keyboard and for screen readers. -->
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<path
			class="hit"
			d={cablePath(cable.start, cable.end)}
			onpointerenter={() => enter(cable.key)}
			onpointerleave={leave}
			onpointerup={() => focusButton(cable.key)}
		/>
		{#if !cable.fits}<circle class="plug" cx={cable.end.x} cy={cable.end.y} r="7" />{/if}
	{/each}
	{#if pulled}<path class={['cable', pulled.flow]} d={pulled.path} />{/if}
	{#each places as dot (dot.id)}<circle class="dot" cx={dot.x} cy={dot.y} r="9" />{/each}
</svg>
{#each cables as cable (cable.key)}
	<button
		type="button"
		class={['icon', 'flat', 'remove', { shown: hovered === cable.key || !cable.fits }]}
		style:left="{cable.button.x}px"
		style:top="{cable.button.y}px"
		data-remove={cable.key}
		aria-label={label(cable)}
		title={label(cable)}
		onpointerenter={() => enter(cable.key)}
		onpointerleave={leave}
		onclick={once(() => remove(cable))}
	>
		<Trash aria-hidden="true" />
	</button>
{/each}

<style>
	svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}
	path {
		fill: none;
		stroke-width: 5;
		stroke-linejoin: round;
	}
	.sound {
		stroke: var(--sound);
	}
	.notes {
		stroke: var(--notes);
	}
	.loose {
		stroke: var(--quiet);
		stroke-dasharray: 3 11;
		stroke-linecap: round;
	}
	.plug {
		fill: var(--paper);
		stroke: var(--quiet);
		stroke-width: 4;
	}
	.dot {
		fill: var(--notes);
		stroke: var(--card);
		stroke-width: 3;
	}
	.hit {
		stroke: transparent;
		stroke-width: 28;
		pointer-events: stroke;
		cursor: pointer;
	}
	.remove {
		position: absolute;
		translate: -50% -50%;
		--face: var(--card);
		border-color: var(--ink);
		border-radius: 50%;
		opacity: 0;
		pointer-events: none;
	}
	.remove:focus,
	.shown {
		opacity: 1;
		pointer-events: auto;
		z-index: 3;
	}
</style>
