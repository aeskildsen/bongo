/**
 * The form of a recorded sound. One number changes how loud each place in the sound is. It follows
 * the length of the part that plays, so it does the same to a short sound and to a long one.
 */

/** What Bongo must know about a recorded sound, for its picture and its loudness. */
export interface Shape {
	/** The loudest place of each part, from 0 to 1. The loudest part is 1. */
	peaks: number[];
	/** In seconds. */
	length: number;
}
/** The part of a sound that plays, from 0 to 10. */
export interface Part {
	place: number;
	end: number;
}
/** The numbers of the setting "play". */
export const WHOLE = 0;
export const HOLD = 1;
export const AGAIN = 2;

/** The ends stay so far from each other. The SynthDef has the same limit. */
export const LEAST = 0.2;
export const partOf = ({ place, end }: Record<string, number>): Part => {
	const start = Math.min(10 - LEAST, place);
	return { place: start, end: Math.max(end, start + LEAST) };
};

/**
 * How loud a place is, from 0 to 1. The place is also from 0 to 1. A form of 5 changes nothing. A
 * lower one makes the sound short, and a higher one makes it start slowly. The SynthDef has the
 * same formula.
 */
export function heightAt(form: number, place: number): number {
	const turn = form / 5 - 1;
	if (turn <= 0) return Math.exp(-30 * turn ** 2 * place);
	return Math.min(1, place / (0.9 * turn)) ** 2;
}

/** The number of a bar in the picture, as a place from 0 to 10. */
export const valueOfBar = (i: number, bars: number): number => ((i + 0.5) / bars) * 10;
export const isInside = ({ place, end }: Part, value: number): boolean =>
	value >= place && value <= end;

/** The form of a kick can remove almost all of it. More than this only makes noise loud. */
const MOST = 8;
/**
 * How much louder a sound must be, because its form made it quieter. It gives back most of the
 * loudness, but not all of it, so that a short sound is not a loud click.
 */
export function boostOf(peaks: number[], part: Part, form: number): number {
	const { place, end } = part;
	let before = 0;
	let after = 0;
	let highest = 0;
	let left = 0;
	peaks.forEach((peak, i) => {
		const value = valueOfBar(i, peaks.length);
		if (!isInside(part, value)) return;
		const now = peak * heightAt(form, (value - place) / (end - place));
		before += peak ** 2;
		after += now ** 2;
		highest = Math.max(highest, peak);
		left = Math.max(left, now);
	});
	if (!after) return 1;
	return Math.min((before / after) ** 0.35, (1.5 * highest) / left, MOST);
}
