<!-- The speaker is the end of all sound. It has the volume of the whole patch, and it shows the sound. -->
<script lang="ts">
	import AudioWaveform from '@lucide/svelte/icons/audio-waveform';
	import ChartColumn from '@lucide/svelte/icons/chart-column';
	import Volume from '@lucide/svelte/icons/volume-2';
	import { m } from '#lib/paraglide/messages.js';
	import { SPEAKER } from '#lib/patch/patch.js';
	import BoxFrame from './BoxFrame.svelte';
	import { onFrame } from './frame.ts';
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
	let tones = $state(false);
	let level = $state(0);
	const patch = $derived(stage.editor.patch);

	function draw(canvas: HTMLCanvasElement) {
		const pen = canvas.getContext('2d')!;
		return onFrame((still) => {
			const wave = stage.player.speaker();
			level = wave ? wave.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0) : 0;
			pen.fillStyle = '#23252f';
			pen.fillRect(0, 0, WIDTH, HEIGHT);
			if (!wave || still) return;
			if (tones) drawTones(pen, stage.player.speakerSpectrum()!);
			else drawWave(pen, wave);
		});
	}

	function drawWave(pen: CanvasRenderingContext2D, wave: Float32Array) {
		// Each picture starts where the wave goes up through zero, so that it stands still.
		let start = 1;
		while (start < 500 && !(wave[start - 1] < 0 && wave[start] >= 0)) start++;
		pen.strokeStyle = '#8fc1ff';
		pen.lineWidth = 3;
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
		<button
			type="button"
			class="icon"
			aria-label={tones ? m.show_wave() : m.show_tones()}
			title={tones ? m.show_wave() : m.show_tones()}
			onclick={() => (tones = !tones)}
		>
			{#if tones}<AudioWaveform aria-hidden="true" />{:else}<ChartColumn aria-hidden="true" />{/if}
		</button>
	{/snippet}
	<canvas width={WIDTH} height={HEIGHT} aria-hidden="true" {@attach draw}></canvas>
	<meter aria-label={m.loudness()} min="0" max="0.5" value={level}></meter>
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
		border-radius: 8px;
	}
	meter {
		width: 100%;
		height: 14px;
	}
</style>
