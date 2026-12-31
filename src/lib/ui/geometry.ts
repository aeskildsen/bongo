/** Places and shapes on the canvas, in pixels. */
export interface Point {
	x: number;
	y: number;
}
export interface Rect extends Point {
	id: string;
	width: number;
	height: number;
}

export const BOX_WIDTH = 300;
/** A box with keys is wider, so that a finger can hit one key. */
export const KEYS_WIDTH = 380;
/** A finger needs wider keys: each black key must be 24 pixels or more (WCAG 2.5.8). */
export const TOUCH_KEYS_WIDTH = 470;
const GAP = 48;
const SIDE = 16;
const PORT_FIRST = 34;
const PORT_NEXT = 56;

export const inputPoint = (box: Point, index: number): Point => ({
	x: box.x + PORT_FIRST + PORT_NEXT * index,
	y: box.y
});
export const outputPoint = (box: Point & { height: number }): Point => ({
	x: box.x + PORT_FIRST,
	y: box.y + box.height
});

/** A cable leaves down and arrives from above. A cable that goes up needs a larger bend. */
const bendOf = (from: Point, to: Point) => {
	const down = to.y - from.y;
	return down > 0 ? Math.max(36, down / 2) : Math.min(160, 70 - down / 3);
};

export function cablePoint(from: Point, to: Point, part: number): Point {
	const bend = bendOf(from, to);
	const rest = 1 - part;
	const mix = (a: number, b: number, c: number, d: number) =>
		rest ** 3 * a + 3 * rest ** 2 * part * b + 3 * rest * part ** 2 * c + part ** 3 * d;
	return {
		x: mix(from.x, from.x, to.x, to.x),
		y: mix(from.y, from.y + bend, to.y - bend, to.y)
	};
}

export function cablePath(from: Point, to: Point): string {
	const bend = bendOf(from, to);
	return `M${from.x} ${from.y}C${from.x} ${from.y + bend} ${to.x} ${to.y - bend} ${to.x} ${to.y}`;
}

/** The path of a cable that has the shape of the sound in it. It moves "most" pixels to each side. */
export function wavePath(from: Point, to: Point, wave: Float32Array, most = 13): string {
	const count = Math.max(16, Math.round(Math.hypot(to.x - from.x, to.y - from.y) / 5));
	const points = Array.from({ length: count + 1 }, (_, i) => cablePoint(from, to, i / count));
	return points
		.map((point, i) => {
			const before = points[Math.max(0, i - 1)];
			const after = points[Math.min(count, i + 1)];
			const length = Math.hypot(after.x - before.x, after.y - before.y) || 1;
			// A signal that is not a number must not hide the cable.
			const sample = wave[Math.floor((i / count) * (wave.length - 1))] || 0;
			const swing =
				Math.sign(sample) *
				Math.min(1, Math.sqrt(Math.abs(sample)) * 1.3) *
				most *
				Math.sqrt(Math.max(0, Math.sin((Math.PI * i) / count)));
			const x = point.x - ((after.y - before.y) / length) * swing;
			const y = point.y + ((after.x - before.x) / length) * swing;
			return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
		})
		.join('');
}

const overlap = (a: Rect, b: Rect) =>
	a.x < b.x + b.width + SIDE &&
	b.x < a.x + a.width + SIDE &&
	a.y < b.y + b.height + GAP &&
	b.y < a.y + a.height + GAP;

/** Moves boxes down until no box is on top of another. Gives the boxes that moved. */
export function settle(boxes: Rect[]): Map<string, number> {
	const moved = new Map<string, number>();
	const done: Rect[] = [];
	for (const box of [...boxes].sort((a, b) => a.y - b.y)) {
		const next = { ...box };
		for (let other; (other = done.find((rect) => overlap(rect, next)));) {
			next.y = other.y + other.height + GAP;
		}
		if (next.y !== box.y) moved.set(box.id, next.y);
		done.push(next);
	}
	return moved;
}

/** The first free place for a new box in the part of the canvas that the person sees. */
export function freeSpot(
	boxes: Rect[],
	view: Point & { width: number },
	{ width, height }: { width: number; height: number }
): Point {
	const edge = view.width < 540 ? 12 : 40;
	const last = Math.max(view.x + edge, view.x + view.width - width - 24);
	for (let y = view.y + 40; ; y += 40) {
		for (let x = view.x + edge; x <= last; x += 20) {
			if (!boxes.some((box) => overlap(box, { id: '', width, height, x, y }))) return { x, y };
		}
	}
}
