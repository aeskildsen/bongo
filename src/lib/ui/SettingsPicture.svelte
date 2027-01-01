<!-- A small picture of the settings that are not in the text of a line. -->
<script lang="ts">
	import { heightAt } from '#lib/sound/form.js';
	import { drawEnvelope } from './envelope.ts';

	let { settings }: { settings: Record<string, number> } = $props();
	const path = $derived.by(() => {
		if ('start' in settings) return drawEnvelope(settings, 56, 28, 3).path;
		if ('form' in settings) {
			const points = Array.from({ length: 26 }, (_, i) => {
				return `L${3 + i * 2} ${25 - 22 * heightAt(settings.form, i / 25)}`;
			});
			return `M3 25${points.join('')}V25`;
		}
		if ('feedback' in settings) {
			return Array.from({ length: 6 }, (_, i) => 22 * (0.15 + settings.feedback * 0.08) ** i)
				.map((height, i) => (height > 1 ? `M${5 + i * 9} 25v${-height}` : ''))
				.join('');
		}
		return Array.from({ length: 4 }, (_, i) => `M${5 + i * (4 + settings.gap * 5)} 21v-14`).join(
			''
		);
	});
</script>

<svg viewBox="0 0 56 28" width="56" height="28" aria-hidden="true"><path d={path} /></svg>

<style>
	path {
		fill: none;
		stroke: currentColor;
		stroke-width: 2.5;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
