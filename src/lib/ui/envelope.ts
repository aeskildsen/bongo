import type { Point } from './geometry.ts';

export type Handle = 'start' | 'stay' | 'fade';
type Settings = Record<string, number>;

/** The parts of the width for the start, the fall to the level that stays, and the fade. */
const START = 0.27;
const FALL = 0.2;
const HELD = 0.62;
const FADE = 0.35;

/** An envelope as a picture. The width is not the exact time. */
export function drawEnvelope(settings: Settings, width: number, height: number, edge: number) {
	const span = width - 2 * edge;
	const low = height - edge;
	const high = edge;
	const top = edge + 2 + (settings.start / 10) * span * START;
	const level = low - (settings.stay / 10) * (low - high);
	const flat = top + 4 + (settings.fade / 10) * span * FALL;
	const up = edge + span * HELD;
	const end = settings.stay > 0 ? up + 4 + (settings.fade / 10) * span * FADE : flat;
	const curve = (x: number, toX: number, toY: number) =>
		`Q${x + (toX - x) * 0.3} ${toY} ${toX} ${toY}`;
	let path = `M${edge} ${low}L${top} ${high}${curve(top, flat, level)}`;
	if (settings.never) path += `L${width - edge} ${level}`;
	else if (settings.stay > 0) path += `L${up} ${level}${curve(up, end, low)}`;
	const handles: Record<Handle, Point> = {
		start: { x: top, y: high },
		stay: { x: (flat + up) / 2, y: level },
		fade: { x: end, y: low }
	};
	return { path, handles };
}

/** The value of a handle that a person puts at this place. */
export function valueAt(
	handle: Handle,
	point: Point,
	settings: Settings,
	width: number,
	height: number,
	edge: number
): number {
	const span = width - 2 * edge;
	const raw =
		handle === 'start'
			? (point.x - edge - 2) / span / START
			: handle === 'stay'
				? (height - edge - point.y) / (height - 2 * edge)
				: settings.stay > 0
					? (point.x - edge - span * HELD - 4) / span / FADE
					: (point.x - edge - 6 - (settings.start / 10) * span * START) / span / FALL;
	return Math.round(Math.max(0, Math.min(1, raw)) * 20) / 2;
}
