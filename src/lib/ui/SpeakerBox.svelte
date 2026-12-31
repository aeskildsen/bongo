<!-- The speaker is the end of all sound. It has the volume of the whole patch, and it shows the sound. -->
<script lang="ts">
	import AudioWaveform from '@lucide/svelte/icons/audio-waveform';
	import ChartColumn from '@lucide/svelte/icons/chart-column';
	import Volume from '@lucide/svelte/icons/volume-2';
	import { m } from '#lib/paraglide/messages.js';
	import { SPEAKER } from '#lib/patch/patch.js';
	import BoxFrame from './BoxFrame.svelte';
	import { onFrame } from './frame.ts';
	import IconButton from './IconButton.svelte';
	import Slider from './Slider.svelte';
	import type { Stage } from './stage.svelte.ts';

	interface Props {
		stage: Stage;
		toCanvas: (event: PointerEvent) => { x: number; y: number };
	}
	let { stage, toCanvas }: Props = $props();

	const WIDTH = 272;
	const HEIGHT = 96;
	const BARS = 40;
	/** The meter is full at this level. */
	const LOUD = 0.5;
	let tones = $state(false);
	let level = $state(0);
	const patch = $derived(stage.editor.patch);

	function draw(canvas: HTMLCanvasElement) {
		const pen = canvas.getContext('2d')!;
		pen.strokeStyle = getComputedStyle(canvas).color;
		pen.lineWidth = 3;
		return onFrame((still) => {
			const wave = stage.player.speaker();
			level = wave ? wave.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0) : 0;
			pen.clearRect(0, 0, WIDTH, HEIGHT);
			if (!wave || still) return;
			if (tones) drawTones(pen, stage.player.speakerSpectrum()!);
			else drawWave(pen, wave);
		});
	}

	function drawWave(pen: CanvasRenderingContext2D, wave: Float32Array) {
		// Each picture starts where the wave goes up through zero, so that it stands still.
		let start = 1;
		while (start < 500 && !(wave[start - 1] < 0 && wave[start] >= 0)) start++;
		pen.beginPath();
		for (let i = 0; i < 512; i++) {
			pen.lineTo((i / 511) * WIDTH, HEIGHT / 2 - wave[start + i] * HEIGHT * 0.95);
		}
		pen.stroke();
	}

	function drawTones(pen: CanvasRenderingContext2D, spectrum: Uint8Array) {
		for (let i = 0; i < BARS; i++) {
			const loud = spectrum[Math.floor(2 ** ((i / BARS) * 8.5))] / 255;
			pen.fillStyle = `hsl(${210 - loud * 160} 85% 65%)`;
			pen.fillRect((i * WIDTH) / BARS, HEIGHT * (1 - loud), WIDTH / BARS - 2, HEIGHT * loud);
		}
	}
</script>

<BoxFrame {stage} id={SPEAKER} place={patch.speaker} {toCanvas} icon={Volume}>
	{#snippet tools()}
		<IconButton
			icon={tones ? AudioWaveform : ChartColumn}
			label={tones ? m.show_wave() : m.show_tones()}
			onclick={() => (tones = !tones)}
		/>
	{/snippet}
	<canvas width={WIDTH} height={HEIGHT} aria-hidden="true" {@attach draw}></canvas>
	<meter
		aria-label={m.loudness()}
		min="0"
		max={LOUD}
		value={level}
		style:--part={Math.min(1, level / LOUD)}
	></meter>
	<Slider
		strong
		label={m.volume()}
		range={{ min: 0, max: 10, step: 0.5 }}
		value={patch.volume}
		change={(next) => stage.editor.change('volume', (p) => (p.volume = next))}
	/>
</BoxFrame>

<style>
	canvas {
		display: block;
		width: 100%;
		/* The pen takes this color for the wave. */
		color: var(--trace);
		background: var(--screen);
		border-radius: var(--round-small);
	}
	/* The browsers draw a meter in different ways, so this one paints itself, as Range.svelte does. */
	meter {
		display: block;
		appearance: none;
		width: 100%;
		height: 8px;
		margin: var(--space-3) 0;
		background: linear-gradient(90deg, var(--sound) calc(var(--part) * 100%), var(--line-soft) 0);
		border: 0;
		border-radius: var(--round-small);
	}
	meter::-webkit-meter-inner-element {
		display: none;
	}
	meter::-moz-meter-bar {
		background: none;
	}
</style>
