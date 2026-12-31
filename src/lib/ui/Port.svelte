<!-- A socket of a box. Pull a cable from it, or click it and then click the other socket. -->
<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import type { Flow } from '#lib/recipe/words.js';
	import { follow } from './drag.ts';
	import { inputPoint, outputPoint } from './geometry.ts';
	import type { Stage } from './stage.svelte.ts';

	interface Props {
		stage: Stage;
		box: string;
		side: 'in' | 'out';
		flow: Flow;
		index?: number;
		toCanvas: (event: PointerEvent) => { x: number; y: number };
	}
	let { stage, box, side, flow, index = 0, toCanvas }: Props = $props();

	const name = $derived(stage.editor.nameOf(box));
	const flowName = $derived(flow === 'notes' ? m.notes() : m.sound());
	const label = $derived(
		side === 'out' ? m.cable_from({ name, flow: flowName }) : m.cable_to({ name, flow: flowName })
	);
	const mine = $derived(
		stage.end?.box === box && stage.end.side === side && stage.end.flow === flow
	);
	/** Nothing hears what this box gives. */
	const lonely = $derived(
		side === 'out' &&
			!stage.editor.patch.cables.some(({ from, to }) => from === box && stage.editor.fits(from, to))
	);
	const accepts = $derived(stage.accepts(box, side, flow));
	const spot = $derived(
		side === 'in'
			? inputPoint({ x: 0, y: 0 }, index)
			: outputPoint({ x: 0, y: 0, height: stage.heights[box] ?? 200 })
	);

	function press() {
		if (mine) return stage.cancel();
		if (accepts) {
			const [from, to] = side === 'in' ? [stage.end!.box, box] : [box, stage.end!.box];
			stage.plug(box);
			stage.say(
				m.cable_connected({ from: stage.editor.nameOf(from), to: stage.editor.nameOf(to) })
			);
			return;
		}
		stage.end = { box, side, flow, pointer: null };
		const wanted = side === 'out' ? 'in' : 'out';
		const possible = document.querySelectorAll(`[data-port="${wanted}:${flow}"]`).length > 0;
		stage.say(possible ? m.cable_help() : m.cable_nowhere());
	}

	let dragged = false;
	function pointerdown(event: PointerEvent) {
		if (event.button || stage.end) return;
		event.stopPropagation();
		dragged = false;
		follow(
			event,
			(_, move) => (stage.end = { box, side, flow, pointer: toCanvas(move) }),
			(moved, up) => {
				if (!moved) return;
				dragged = true;
				const under = document.elementFromPoint(up.clientX, up.clientY);
				drop(under?.closest<HTMLElement>('[data-box]')?.dataset.box);
			}
		);
	}

	/** A cable can fall anywhere on a box. It finds the correct socket. */
	function drop(target: string | undefined) {
		if (target && target !== box) {
			const fits = side === 'out' ? stage.editor.fits(box, target) : stage.editor.fits(target, box);
			if (fits) stage.plug(target);
			else stage.say(m.cable_wrong({ name: stage.editor.nameOf(target), flow: flowName }));
		}
		stage.end = null;
	}

	function click() {
		// The click after a drag is not a press.
		if (dragged) dragged = false;
		else press();
	}
</script>

<button
	type="button"
	class={['port', flow, side, { mine, accepts, lonely }]}
	style:left="{spot.x}px"
	style:top="{spot.y}px"
	aria-label={label}
	title={label}
	aria-pressed={mine}
	data-port="{side}:{flow}"
	onpointerdown={pointerdown}
	onclick={click}
>
	<span></span>
</button>

<style>
	.port {
		position: absolute;
		translate: -50% -50%;
		width: var(--press);
		height: var(--press);
		padding: 0;
		border: 0;
		background: none;
		touch-action: none;
		cursor: crosshair;
		z-index: 2;
	}
	.port:hover:not(:disabled) {
		background: none;
	}
	span {
		width: 22px;
		height: 22px;
		border: 3px solid var(--card);
		outline: 2px solid var(--ink);
		background: var(--sound);
		border-radius: 50%;
	}
	.notes span {
		background: var(--notes);
		border-radius: 0;
	}
	.port:hover span,
	.accepts span,
	.mine span {
		width: 30px;
		height: 30px;
	}
	/* Design rule 23: the ring moves only when the person permits it. */
	.lonely span {
		box-shadow: 0 0 0 7px var(--active);
	}
	@media (prefers-reduced-motion: no-preference) {
		.lonely span {
			animation: call 1.4s ease-in-out infinite;
		}
	}
	@keyframes call {
		50% {
			box-shadow: 0 0 0 2px transparent;
		}
	}
	.accepts span {
		outline: 6px solid var(--active);
	}
	.mine span {
		outline: 6px solid var(--ink);
	}
</style>
