import { m } from '../paraglide/messages.js';
import type { Box } from './patch.ts';
import type { ShelfName } from './shelf.ts';

const NAMES: Record<ShelfName | 'Speaker', () => string> = {
	Keyboard: m.box_keyboard,
	Metronome: m.box_metronome,
	Steps: m.box_steps,
	Beat: m.box_beat,
	Dice: m.box_dice,
	'Note changer': m.box_note_changer,
	'Sound maker': m.box_sound_maker,
	Kick: m.box_kick,
	Snare: m.box_snare,
	Hat: m.box_hat,
	Sample: m.box_sample,
	Echo: m.box_echo,
	'Ping pong': m.box_pingpong,
	Empty: m.box_empty,
	Speaker: m.box_speaker
};

/** The name in the language of the screen. A kind that this version does not know stays as it is. */
export const kindName = (kind: string): string =>
	Object.hasOwn(NAMES, kind) ? NAMES[kind as ShelfName]() : kind;

/** The name that a person gave the box, or else the name of its kind. */
export const boxName = (box: Box): string => box.name.trim() || kindName(box.kind);
