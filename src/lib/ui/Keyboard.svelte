<!--
	Keys to play on. The letters play the keyboard that a person used last, but not while they write.
	Each key shows its note number, so that a person can use it in a recipe.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import type { Line } from '#lib/patch/patch.js';
	import { isBlack, KEY_CODES, keyPlace, letterOf, NARROW_KEYS, takesText } from './keys.ts';
	import { narrow } from './screen.ts';
	import { settings } from './settings.svelte.ts';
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

	let focused = $state(false);
	/** Do the letters play this keyboard now? */
	const listens = $derived(
		focused || (settings.letters && stage.played === line.id && !stage.typing)
	);

	/**
	 * What holds each piano key: a key of the computer, a finger or the mouse. The same one lets it
	 * go, also when the focus is on a different piano key by then.
	 */
	let holders = $state.raw<ReadonlyMap<string, number>>(new Map());
	const down = $derived([...holders.values()]);
	/** The Tab key stops only once on the keys. The arrow keys go from key to key. */
	let current = $state(0);
	let keys: HTMLElement;

	function press(holder: string, key: number) {
		if (holders.has(holder)) return;
		if (!down.includes(key)) player.keyDown(line.id, key);
		holders = new Map(holders).set(holder, key);
	}
	function release(holder: string) {
		const key = holders.get(holder);
		if (key === undefined) return;
		holders = new Map([...holders].filter(([other]) => other !== holder));
		if (![...holders.values()].includes(key)) player.keyUp(line.id, key);
	}
	const releaseAll = () => [...holders.keys()].forEach(release);
	$effect(() => {
		void line.id;
		return () => untrack(releaseAll);
	});

	function keydown(event: KeyboardEvent) {
		if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
		const onKeys = keys.contains(event.target as Node);
		if (!onKeys && (!listens || takesText(event.target))) return;
		const step = onKeys ? { ArrowRight: 1, ArrowLeft: -1 }[event.key] : undefined;
		const octaveStep = { KeyZ: -1, KeyX: 1 }[event.code];
		const key =
			onKeys && [' ', 'Enter'].includes(event.key) ? current : KEY_CODES.indexOf(event.code);
		if (step) {
			current = (current + step + shown.length) % shown.length;
			keys.querySelectorAll('button')[current].focus();
		} else if (octaveStep) {
			if (!event.repeat) stage.shiftOctave(line, octaveStep);
		} else if (key >= 0) {
			if (!event.repeat) press(event.code, key);
		} else return;
		event.preventDefault();
	}
	function keyup(event: KeyboardEvent) {
		// While the Command key is down, a Mac does not tell when a letter goes up.
		if (event.key === 'Meta') releaseAll();
		else release(event.code);
	}
	function start(node: HTMLElement) {
		if (first) node.querySelector('button')?.focus({ preventScroll: true });
	}
</script>

<svelte:window onblur={releaseAll} onkeydown={keydown} onkeyup={keyup} />

<div
	class={['keyboard', { listens }]}
	role="group"
	aria-label={m.keyboard()}
	onfocusin={() => {
		focused = true;
		stage.played = line.id;
	}}
	onfocusout={() => (focused = false)}
>
	<div bind:this={keys} class="keys" {@attach start}>
		{#each shown as code, key (code)}
			<button
				type="button"
				class={['key', 'flat', { black: isBlack(key), down: down.includes(key) }]}
				style:left="{(keyPlace(key) * 100) / whites}%"
				style:width="{(isBlack(key) ? 68 : 100) / whites}%"
				tabindex={key === current ? 0 : -1}
				aria-label="{letterOf(code, getLocale())} {noteOf(key)}"
				onpointerdown={(event) => {
					if (event.button) return;
					current = key;
					stage.played = line.id;
					event.currentTarget.setPointerCapture(event.pointerId);
					press(`pointer:${event.pointerId}`, key);
				}}
				onpointerup={(event) => release(`pointer:${event.pointerId}`)}
				onpointercancel={(event) => release(`pointer:${event.pointerId}`)}
			>
				<kbd>{letterOf(code, getLocale())}</kbd>&#32;<small>{noteOf(key)}</small>
			</button>
		{/each}
	</div>
</div>

<style>
	.keyboard {
		margin: var(--space-3) 0;
	}
	/* Design rule 22: it is clear that the letters now play notes. */
	.listens {
		background: var(--active);
		--ring: 5px;
		outline: var(--ring) solid var(--active);
		box-shadow: 0 0 0 7px var(--active-edge);
	}
	.keys {
		position: relative;
		height: 96px;
	}
	.key {
		--face: var(--card);
		--face-hover: var(--button-hover);
		position: absolute;
		height: 100%;
		min-width: 0;
		padding: 0 0 var(--space-2);
		flex-direction: column;
		justify-content: end;
		gap: 0;
		border-color: var(--ink);
		border-radius: 0 0 var(--round-small) var(--round-small);
		touch-action: none;
	}
	.black {
		--face: var(--ink);
		--face-hover: var(--main-hover);
		z-index: 1;
		height: 62%;
		color: var(--on-strong);
	}
	.key.down {
		--face: var(--notes-lit);
		--face-hover: var(--notes-lit);
		color: var(--ink);
	}
	.key:focus-visible {
		outline-offset: -6px;
		box-shadow: none;
	}
	kbd {
		font: 700 var(--text-small) / 1.1 var(--font);
	}
	small {
		font-size: var(--text-tiny);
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
			font-size: var(--text-small);
		}
	}
</style>
