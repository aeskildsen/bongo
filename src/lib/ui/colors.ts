import { m } from '../paraglide/messages.js';

/** The colors that a person can give a box. Dark text is easy to read on all of them. */
const COLORS: Record<string, { value: string; label: () => string }> = {
	red: { value: '#ff9d94', label: m.color_red },
	orange: { value: '#ffb870', label: m.color_orange },
	yellow: { value: '#ffe066', label: m.color_yellow },
	green: { value: '#a5dd8f', label: m.color_green },
	turquoise: { value: '#7fdcd2', label: m.color_turquoise },
	blue: { value: '#92bdff', label: m.color_blue },
	purple: { value: '#cfaef8', label: m.color_purple },
	pink: { value: '#ffa3d2', label: m.color_pink }
};
export const COLOR_NAMES = Object.keys(COLORS);

/** Gives null for a color that this version does not know, and for a box without a color. */
export const colorValue = (name: string): string | null =>
	Object.hasOwn(COLORS, name) ? COLORS[name].value : null;
export const colorLabel = (name: string): string => COLORS[name].label();
