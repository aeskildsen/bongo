/**
 * The form of a recorded sound: one number makes it fade in or fade out. The fade follows the length
 * of the part that plays, so it does the same to a short sound and to a long one.
 */

/** What Bongo must know about a recorded sound, for its picture. */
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
export const tenth = (value: number): number => Math.round(value * 10) / 10;
/** The ends stay so far from each other. The SynthDef has the same limit. */
export const LEAST = 0.2;
export const partOf = ({ place, end }: Record<string, number>): Part => {
	const start = Math.min(10 - LEAST, place);
	return { place: start, end: Math.max(end, start + LEAST) };
};

/** The same part of the sound in its mirror image. */
export const mirrored = ({ place, end }: Part): Part => ({
	place: tenth(10 - end),
	end: tenth(10 - place)
});

/**
 * How loud a place is, from 0 to 1. The place is also from 0 to 1. A form of 0 changes nothing. At
 * -10 the sound fades out from its start to its end, and at 10 it fades in. Between them, the fade
 * is shorter. The SynthDef has the same formula.
 */
export function heightAt(form: number, place: number): number {
	if (form === 0) return 1;
	const long = Math.abs(form) / 10;
	return Math.min(1, (form < 0 ? 1 - place : place) / long);
}

/** The number of a bar in the picture, as a place from 0 to 10. */
export const valueOfBar = (i: number, bars: number): number => ((i + 0.5) / bars) * 10;
export const isInside = ({ place, end }: Part, value: number): boolean =>
	value >= place && value <= end;
