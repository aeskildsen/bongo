import { envelopeTimes } from '../sound/machine.ts';
import type { Point } from './geometry.ts';

export type Handle = 'start' | 'stay' | 'fade';
type Settings = Record<string, number>;

/** The parts of the width for the start, the fall to the level that stays, and the fade. */
const START = 0.27;
const FALL = 0.2;
const HELD = 0.62;
const FADE = 0.35;

/** The important places of the picture. The width is not the exact time. */
function placesOf(settings: Settings, width: number, height: number, edge: number) {
	const span = width - 2 * edge;
	const low = height - edge;
	const high = edge;
	const top = edge + 2 + (settings.start / 10) * span * START;
	const level = low - (settings.stay / 10) * (low - high);
	const flat = top + 4 + (settings.fade / 10) * span * FALL;
	const up = edge + span * HELD;
	const end = settings.stay > 0 ? up + 4 + (settings.fade / 10) * span * FADE : flat;
	return { low, high, top, level, flat, up, end };
}

/** A curve starts fast and ends slowly. This is its middle point. */
const bendAt = (x: number, toX: number) => x + (toX - x) * 0.3;

/** An envelope as a picture. */
export function drawEnvelope(settings: Settings, width: number, height: number, edge: number) {
	const { low, high, top, level, flat, up, end } = placesOf(settings, width, height, edge);
	const curve = (x: number, toX: number, toY: number) => `Q${bendAt(x, toX)} ${toY} ${toX} ${toY}`;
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

/**
 * Where a sound is on the picture now, or null when it is over. "played" is the time since it
 * started, and "ended" is the time since its end, in seconds. While the sound stays, the point goes
 * slowly to the end of the flat part, and it waits there.
 */
export function playheadAt(
	settings: Settings,
	played: number,
	ended: number | null,
	width: number,
	height: number,
	edge: number
): Point | null {
	if (played < 0) return null;
	const { low, high, top, level, flat, up, end } = placesOf(settings, width, height, edge);
	const { rise, fade } = envelopeTimes(settings);
	const onCurve = (part: number, from: Point, to: Point): Point => {
		const rest = 1 - part;
		return {
			x: rest ** 2 * from.x + 2 * rest * part * bendAt(from.x, to.x) + part ** 2 * to.x,
			y: rest ** 2 * from.y + (1 - rest ** 2) * to.y
		};
	};
	const stays = settings.stay > 0 || Boolean(settings.never);
	if (stays && ended !== null && ended >= 0) {
		if (ended >= fade || settings.never) return null;
		return onCurve(ended / fade, { x: up, y: level }, { x: end, y: low });
	}
	if (played < rise) {
		const part = played / rise;
		return { x: edge + part * (top - edge), y: low + part * (high - low) };
	}
	const falling = (played - rise) / fade;
	if (falling < 1) return onCurve(falling, { x: top, y: high }, { x: flat, y: level });
	if (!stays) return null;
	const last = settings.never ? width - edge : up;
	return { x: last - (last - flat) * Math.exp(-(falling - 1) * fade), y: level };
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
