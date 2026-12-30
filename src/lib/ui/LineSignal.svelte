<!-- What comes out of a line now: a wave for sound, or a light for each note. -->
<script lang="ts">
	import type { Flow } from '#lib/recipe/words.js';
	import type { Player } from '#lib/sound/player.svelte.js';
	import { onFrame } from './frame.ts';

	let { player, line, flow }: { player: Player; line: string; flow: Flow } = $props();

	const WIDTH = 56;
	const HEIGHT = 28;
	const LIGHT_TIME = 120;
	let lit = $state(false);

	function drawWave(canvas: HTMLCanvasElement) {
		const pen = canvas.getContext('2d')!;
		return onFrame((still) => {
			const wave = still ? null : player.wave(line);
			pen.clearRect(0, 0, WIDTH, HEIGHT);
			pen.strokeStyle = '#2467c9';
			pen.lineWidth = 2;
			pen.beginPath();
			let start = 1;
			while (wave && start < 500 && !(wave[start - 1] < 0 && wave[start] >= 0)) start++;
			for (let x = 0; x <= WIDTH; x++) {
				const sample = wave?.[start + x * 8] ?? 0;
				const swing = Math.sign(sample) * Math.min(1, Math.sqrt(Math.abs(sample)));
				pen.lineTo(x, HEIGHT / 2 - swing * (HEIGHT / 2 - 2));
			}
			pen.stroke();
		});
	}

	$effect(() => {
		if (flow !== 'notes') return;
		let off: ReturnType<typeof setTimeout>;
		const listener = (node: string, delay: number) => {
			if (node !== line) return;
			setTimeout(() => {
				lit = true;
				clearTimeout(off);
				off = setTimeout(() => (lit = false), LIGHT_TIME);
			}, delay);
		};
		player.noteListeners.add(listener);
		return () => player.noteListeners.delete(listener);
	});
</script>

{#if flow === 'sound'}
	<canvas width={WIDTH} height={HEIGHT} aria-hidden="true" {@attach drawWave}></canvas>
{:else}
	<span class={{ lit }} aria-hidden="true"></span>
{/if}

<style>
	canvas {
		flex: none;
	}
	span {
		flex: none;
		width: 18px;
		height: 18px;
		margin: 0 19px;
		border: 3px solid var(--notes);
		border-radius: 3px;
	}
	.lit {
		background: var(--notes);
	}
</style>
