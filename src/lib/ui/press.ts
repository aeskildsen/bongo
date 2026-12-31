/**
 * Does something only for the first press of a double click. Use it for a button that adds or
 * removes something, because a different button can then be below the pointer.
 */
export const once =
	(action: () => void) =>
	(event: MouseEvent): void => {
		if (event.detail < 2) action();
	};
