<!-- A socket of a box. Pull a cable from it, or click it and then click the other socket. -->
<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import type { Flow } from '#lib/recipe/words.js';
	import { follow } from './drag.ts';
	import { inputPoint, outputPoint } from './geometry.ts';
	import Socket from './Socket.svelte';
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
		if (accepts) return void stage.land(box);
		stage.end = { box, side, flow, pointer: null };
		const wanted = side === 'out' ? 'in' : 'out';
		const possible = document.querySelectorAll(`[data-port="${wanted}:${flow}"]`).length > 0;
		stage.say(possible ? m.cable_help() : m.cable_nowhere());
	}

	/** A hand is not steady: a drag that ends this near is a click. */
	const NEAR = 24;
	let dragged = false;
	function pointerdown(event: PointerEvent) {
		if (event.button) return;
		event.stopPropagation();
		dragged = false;
		follow(
			event,
			(_, move) => (stage.end = { box, side, flow, pointer: toCanvas(move) }),
			(moved, up) => {
				if (!moved) return;
				dragged = true;
				// The browser sends the click of this drag before the next task.
				setTimeout(() => (dragged = false));
				const under = document.elementFromPoint(up.clientX, up.clientY);
				const target = under?.closest<HTMLElement>('[data-box]')?.dataset.box;
				const far = Math.hypot(up.clientX - event.clientX, up.clientY - event.clientY);
				if (target && target !== box) stage.land(target);
				stage.end = null;
				if (target === box && far < NEAR) press();
			}
		);
	}

	function click() {
		// The click after a drag is not a press.
		if (dragged) dragged = false;
		else press();
	}
</script>

<button
	type="button"
	class={['port', 'flat', flow, side, { mine, accepts, lonely }]}
	style:left="{spot.x}px"
	style:top="{spot.y}px"
	aria-label={label}
	title={label}
	aria-pressed={mine}
	data-port="{side}:{flow}"
	onpointerdown={pointerdown}
	onclick={click}
>
	<span><Socket {flow} /></span>
</button>

<style>
	.port {
		--face-hover: none;
		position: absolute;
		translate: -50% -50%;
		padding: 0;
		border: 0;
		touch-action: none;
		cursor: crosshair;
		z-index: 2;
	}
	/* The ring has the shape of the socket, and a dark edge that makes the yellow visible. */
	span {
		--ring: 0 0 0 7px var(--active), 0 0 0 9px var(--active-edge);
	}
	.sound span {
		border-radius: 50%;
	}
	.port:hover span,
	.accepts span,
	.mine span {
		scale: 1.3;
	}
	.accepts span {
		box-shadow: var(--ring);
	}
	.mine span {
		box-shadow: 0 0 0 6px var(--ink);
	}
	.lonely:not(.mine) span {
		box-shadow: var(--ring);
	}
	/* Design rule 23: the ring moves only when the person permits it. */
	@media (prefers-reduced-motion: no-preference) {
		.lonely:not(.mine, .accepts) span {
			animation: call 1.4s ease-in-out infinite;
		}
	}
	@keyframes call {
		50% {
			box-shadow:
				0 0 0 2px transparent,
				0 0 0 2px transparent;
		}
	}
</style>
