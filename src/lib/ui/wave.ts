/** The two ends of the part of a recorded sound that plays. They are numbers from 0 to 10. */
export type Edge = 'place' | 'end';
export type Part = Record<Edge, number>;

/** The ends stay so far from each other. The SynthDef has the same limit. */
export const LEAST = 0.2;
const tenth = (value: number) => Math.round(value * 10) / 10;

/** A new place for one end. It never passes the other end. */
export const moved = (part: Part, edge: Edge, value: number): number =>
	tenth(
		edge === 'place'
			? Math.max(0, Math.min(part.end - LEAST, value))
			: Math.min(10, Math.max(part.place + LEAST, value))
	);

/** The end that is nearest to a place. */
export const nearest = (part: Part, value: number): Edge =>
	Math.abs(value - part.place) <= Math.abs(value - part.end) && value < part.end ? 'place' : 'end';

/**
 * Where a sound is now, from 0 to 10, or null when it is at its end. "played" is in seconds, at the
 * speed of the sound. A sound that never stops goes around.
 */
export function placeNow(
	part: Part,
	played: number,
	length: number,
	around: boolean
): number | null {
	const end = Math.max(part.end, part.place + LEAST);
	const gone = (played / length) * 10;
	if (gone < 0) return null;
	if (around) return part.place + (gone % (end - part.place));
	return part.place + gone < end ? part.place + gone : null;
}
