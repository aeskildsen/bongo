import { MediaQuery } from 'svelte/reactivity';

/**
 * A phone, or a window that is small in one direction. The bars become smaller, and an open recipe
 * covers the boxes. The styles use the same sizes.
 */
export const small = new MediaQuery('(max-width: 860px), (max-height: 500px)', false);
/** A phone that stands up. */
export const narrow = new MediaQuery('(max-width: 540px)', false);
/** A phone on its side. It has no place for a bar at the bottom. */
export const low = new MediaQuery('(max-height: 500px)', false);
/** A finger is the usual pointer. A text field then opens a keyboard that covers half of the screen. */
export const touch = new MediaQuery('(pointer: coarse)', false);
