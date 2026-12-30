/** Calls "draw" for each picture of the screen. "still" is true when the person asks for less movement. */
export function onFrame(draw: (still: boolean) => void): () => void {
	const less = matchMedia('(prefers-reduced-motion: reduce)');
	let frame = requestAnimationFrame(function next() {
		frame = requestAnimationFrame(next);
		draw(less.matches);
	});
	return () => cancelAnimationFrame(frame);
}
