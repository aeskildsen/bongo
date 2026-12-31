import { cubicOut } from 'svelte/easing';
import type { TransitionConfig } from 'svelte/transition';

/**
 * A new part of a box lights up for a moment, so that a person sees what the recipe changed. Use it
 * with "in:". It does not play when the page or the box itself is new. With less movement on the
 * screen, only the color changes.
 */
export function splash(element: Element): TransitionConfig {
	const active = getComputedStyle(element).getPropertyValue('--active');
	const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const light = (part: number, rest: number) => {
		const color = (much: number) => `color-mix(in srgb, ${active} ${rest * much}%, transparent)`;
		const ring = still ? 0 : 4 + part * 18;
		return `background: ${color(100)}; box-shadow: 0 0 0 ${ring}px ${color(70)}; border-radius: 8px;`;
	};
	return { duration: 1100, easing: cubicOut, css: light };
}
