import type { Point } from './geometry.ts';

/** A movement of fewer pixels is a click. */
const CLICK = 5;

/**
 * Follows the pointer until it goes up. The distances are from the start.
 * "end" gets true when the pointer moved, and false when it was only a click.
 */
export function follow(
	event: PointerEvent,
	move: (distance: Point, event: PointerEvent) => void,
	end: (moved: boolean, event: PointerEvent) => void
): void {
	const start = { x: event.clientX, y: event.clientY };
	let moved = false;
	const onmove = (next: PointerEvent) => {
		if (next.pointerId !== event.pointerId) return;
		// The button went up at a place where the page could not see it.
		if (next.pointerType === 'mouse' && !next.buttons) return onend(next);
		const distance = { x: next.clientX - start.x, y: next.clientY - start.y };
		moved ||= Math.hypot(distance.x, distance.y) > CLICK;
		if (moved) move(distance, next);
	};
	const onend = (next: PointerEvent) => {
		if (next.pointerId !== event.pointerId) return;
		removeEventListener('pointermove', onmove);
		removeEventListener('pointerup', onend);
		removeEventListener('pointercancel', onend);
		end(moved, next);
	};
	addEventListener('pointermove', onmove);
	addEventListener('pointerup', onend);
	addEventListener('pointercancel', onend);
}
