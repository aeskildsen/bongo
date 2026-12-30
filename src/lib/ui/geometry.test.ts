import { expect, test } from 'vitest';
import { BOX_WIDTH, freeSpot, settle, wavePath, type Rect } from './geometry.ts';

const rect = (id: string, x: number, y: number, height = 200): Rect => ({
	id,
	x,
	y,
	width: BOX_WIDTH,
	height
});

test('boxes that touch move down, and the others stay', () => {
	const moved = settle([rect('a', 0, 40), rect('b', 10, 100), rect('c', 800, 60)]);
	expect([...moved.keys()]).toEqual(['b']);
	expect(moved.get('b')).toBeGreaterThan(240);
});

test('after the boxes made room, nothing moves again', () => {
	const boxes = [rect('a', 0, 40), rect('b', 10, 100), rect('c', 40, 120), rect('d', 300, 90)];
	const moved = settle(boxes);
	expect(settle(boxes.map((box) => ({ ...box, y: moved.get(box.id) ?? box.y }))).size).toBe(0);
});

test('a new box gets a free place in the part that is visible', () => {
	const boxes = [rect('a', 60, 40), rect('b', 440, 40)];
	const spot = freeSpot(boxes, { x: 0, y: 0, width: 900 }, { width: BOX_WIDTH, height: 200 });
	expect(settle([...boxes, rect('new', spot.x, spot.y)]).size).toBe(0);
	expect(spot.x + BOX_WIDTH).toBeLessThan(900);
});

test('a silent cable has no waves', () => {
	const path = wavePath({ x: 10, y: 0 }, { x: 10, y: 200 }, new Float32Array(1024));
	expect(path.match(/[ML](\S+) /g)!.every((part) => part.includes('10.0'))).toBe(true);
});
