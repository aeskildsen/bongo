import type { TransitionConfig } from 'svelte/transition';

/**
 * A new part of a box lights up for a moment, so that a person sees what the recipe changed. Use it
 * with "in:". It does not play when the page or the box itself is new. With less movement on the
 * screen, only the color changes.
 */
export function splash(element: Element): TransitionConfig {
	const active = getComputedStyle(element).getPropertyValue('--active');
	const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const light = (_part: number, rest: number) => {
		// The ring grows fast at first, and the color goes away slowly.
		const color = (much: number) => `color-mix(in srgb, ${active} ${rest * much}%, transparent)`;
		const ring = still ? 0 : 22 * (1 - rest ** 3);
		return `background: ${color(100)}; box-shadow: 0 0 0 ${ring}px ${color(70)}; border-radius: var(--round-press);`;
	};
	return { duration: 1400, css: light };
}
