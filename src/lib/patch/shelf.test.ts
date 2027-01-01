import { expect, test } from 'vitest';
import { SHELF_GROUPS, SHELF_NAMES } from './shelf.ts';

test('each box is in the group that its sockets show', () => {
	const names = Object.fromEntries(
		Object.entries(SHELF_GROUPS).map(([group, boxes]) => [group, boxes.map(({ name }) => name)])
	);
	expect(names).toEqual({
		'make-notes': ['Keyboard', 'Metronome', 'Steps', 'Beat'],
		'change-notes': ['Dice', 'Note changer'],
		'make-sound': ['Sound maker', 'Kick', 'Snare', 'Hat', 'Sample'],
		'change-sound': ['Echo', 'Ping pong']
	});
	// Only the empty box has no sockets, so it has no group.
	expect(Object.values(names).flat()).toHaveLength(SHELF_NAMES.length - 1);
});
