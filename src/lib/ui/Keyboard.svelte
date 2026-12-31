<!--
	Keys to play on. The letters work only while the keyboard has the focus.
	Each key shows its note number, so that a person can use it in a recipe.
-->
<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import type { Line } from '#lib/patch/patch.js';
	import { isBlack, KEY_CODES, keyPlace, letterOf, NARROW_KEYS } from './keys.ts';
	import { narrow } from './screen.ts';
	import type { Stage } from './stage.svelte.ts';

	interface Props {
		stage: Stage;
		/** The line with the word "keys". Its number is the octave. */
		line: Line;
		/** This keyboard gets the focus when the page opens. */
		first?: boolean;
	}
	let { stage, line, first = false }: Props = $props();

	const player = $derived(stage.player);
	const octave = $derived(stage.octaveOf(line));
	const noteOf = (key: number) => 12 * (octave + 1) + key;
	const shown = $derived(narrow.current ? KEY_CODES.slice(0, NARROW_KEYS) : KEY_CODES);
	const whites = $derived(shown.filter((_, key) => !isBlack(key)).length);

	let down = $state<number[]>([]);
	/** The Tab key stops only once on the keys. The arrow keys go from key to key. */
	let current = $state(0);
	let keys: HTMLElement;

	function press(key: number) {
		if (down.includes(key)) return;
		down.push(key);
		player.keyDown(key);
	}
	function release(key: number) {
		if (!down.includes(key)) return;
		down = down.filter((other) => other !== key);
		player.keyUp(key);
	}
	const releaseAll = () => [...down].forEach(release);

	const keyOf = (event: KeyboardEvent) =>
		[' ', 'Enter'].includes(event.key) ? current : KEY_CODES.indexOf(event.code);

	function keydown(event: KeyboardEvent) {
		if (event.ctrlKey || event.metaKey || event.altKey) return;
		const onKeys = keys.contains(event.target as Node);
		const step = onKeys ? { ArrowRight: 1, ArrowLeft: -1 }[event.key] : undefined;
		const octaveStep = { KeyZ: -1, KeyX: 1 }[event.code];
		const key = onKeys || KEY_CODES.includes(event.code) ? keyOf(event) : -1;
		if (step) {
			current = (current + step + shown.length) % shown.length;
			keys.querySelectorAll('button')[current].focus();
		} else if (octaveStep) stage.shiftOctave(line, octaveStep);
		else if (key >= 0) {
			if (!event.repeat) press(key);
		} else return;
		event.preventDefault();
	}
	function focusout(event: FocusEvent & { currentTarget: HTMLElement }) {
		if (!event.currentTarget.contains(event.relatedTarget as Node | null)) releaseAll();
	}
	function start(node: HTMLElement) {
		if (first) node.querySelector('button')?.focus({ preventScroll: true });
	}
</script>

<svelte:window onblur={releaseAll} />

<!-- The group takes the keys for all its buttons. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
	class="keyboard"
	role="group"
	aria-label={m.keyboard()}
	onkeydown={keydown}
	onkeyup={(event) => release(keyOf(event))}
	onfocusout={focusout}
>
	<div bind:this={keys} class="keys" {@attach start}>
		{#each shown as code, key (code)}
			<button
				type="button"
				class={['key', { black: isBlack(key), down: down.includes(key) }]}
				style:left="{(keyPlace(key) * 100) / whites}%"
				style:width="{(isBlack(key) ? 68 : 100) / whites}%"
				tabindex={key === current ? 0 : -1}
				aria-label="{letterOf(code, getLocale())} {noteOf(key)}"
				onpointerdown={(event) => {
					current = key;
					event.currentTarget.setPointerCapture(event.pointerId);
					press(key);
				}}
				onpointerup={() => release(key)}
				onpointercancel={() => release(key)}
			>
				<kbd>{letterOf(code, getLocale())}</kbd>&#32;<small>{noteOf(key)}</small>
			</button>
		{/each}
	</div>
</div>

<style>
	.keyboard {
		margin: 6px 0;
	}
	/* Design rule 22: it is clear that the letters now play notes. */
	.keyboard:focus-within {
		background: var(--active);
		outline: 6px solid var(--active);
		box-shadow: 0 0 0 8px var(--ink);
	}
	.keys {
		position: relative;
		height: 96px;
	}
	.key {
		position: absolute;
		height: 100%;
		min-width: 0;
		padding: 0 0 4px;
		flex-direction: column;
		justify-content: end;
		gap: 0;
		background: var(--card);
		border-color: var(--ink);
		border-radius: 0 0 6px 6px;
		touch-action: none;
	}
	.black {
		z-index: 1;
		height: 62%;
		background: var(--ink);
		color: #fff;
	}
	.black:hover:not(.down) {
		background: var(--ink);
	}
	@media (hover: hover) {
		.black:hover:not(.down) {
			background: #4a4f60;
		}
	}
	.key.down,
	.key.down:hover {
		background: #ff9d3c;
		color: var(--ink);
	}
	.key:focus-visible {
		outline-offset: -6px;
	}
	kbd {
		font: 700 14px/1.1 system-ui;
	}
	small {
		font-size: 12px;
		line-height: 1.2;
	}
	/* On a phone the keys need all the width, and there are no letters to press. */
	@media (max-width: 540px) {
		.keys {
			height: 130px;
		}
		kbd {
			display: none;
		}
		small {
			font-size: 14px;
		}
	}
</style>
