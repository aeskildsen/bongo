/** A small picture for each word: what it is, or what it does to a sound. */
import type { LucideIcon } from '@lucide/svelte';
import ArrowLeftRight from '@lucide/svelte/icons/arrow-left-right';
import ArrowUpDown from '@lucide/svelte/icons/arrow-up-down';
import Bell from '@lucide/svelte/icons/bell';
import Bot from '@lucide/svelte/icons/bot';
import CassetteTape from '@lucide/svelte/icons/cassette-tape';
import CircleDot from '@lucide/svelte/icons/circle-dot';
import Cuboid from '@lucide/svelte/icons/cuboid';
import Dice from '@lucide/svelte/icons/dice-5';
import Dices from '@lucide/svelte/icons/dices';
import Disc from '@lucide/svelte/icons/disc-3';
import Drum from '@lucide/svelte/icons/drum';
import Footprints from '@lucide/svelte/icons/footprints';
import Guitar from '@lucide/svelte/icons/guitar';
import Hammer from '@lucide/svelte/icons/hammer';
import Hand from '@lucide/svelte/icons/hand';
import HatGlasses from '@lucide/svelte/icons/hat-glasses';
import Hourglass from '@lucide/svelte/icons/hourglass';
import Laugh from '@lucide/svelte/icons/laugh';
import Layers from '@lucide/svelte/icons/layers';
import Grid from '@lucide/svelte/icons/layout-grid';
import Metronome from '@lucide/svelte/icons/metronome';
import Piano from '@lucide/svelte/icons/piano';
import Puzzle from '@lucide/svelte/icons/puzzle';
import Repeat from '@lucide/svelte/icons/repeat';
import Speaker from '@lucide/svelte/icons/speaker';
import Speech from '@lucide/svelte/icons/speech';
import UserRound from '@lucide/svelte/icons/user-round';
import Warehouse from '@lucide/svelte/icons/warehouse';
import Zap from '@lucide/svelte/icons/zap';
import type { SampleGroup } from '../recipe/samples.ts';

export const WORD_ICONS: Record<string, LucideIcon> = {
	keys: Piano,
	metro: Metronome,
	steps: Footprints,
	beat: Grid,
	up: ArrowUpDown,
	repeat: Repeat,
	chord: Layers,
	chance: Dice,
	random: Dices,
	penta: Puzzle,
	blues: HatGlasses,
	wait: Hourglass,
	talk: Speech,
	robot: Bot,
	bell: Bell,
	pluck: Guitar,
	wood: Cuboid,
	kick: CircleDot,
	snare: Drum,
	hat: Disc,
	sample: CassetteTape,
	pingpong: ArrowLeftRight,
	room: Warehouse
};

export const SAMPLE_ICONS: Record<SampleGroup | 'own', LucideIcon> = {
	own: UserRound,
	drums: Drum,
	kicks: CircleDot,
	cymbals: Disc,
	tabla: Hand,
	hits: Hammer,
	electric: Zap,
	bass: Speaker,
	tones: Guitar,
	robots: Bot,
	loops: Repeat,
	odd: Laugh
};

const turn = 2 * Math.PI;
/** A line through a square of 24. The function gives a height from -1 to 1 for each part from 0 to 1. */
const wave = (height: (part: number) => number): string =>
	Array.from({ length: 49 }, (_, i) => {
		const y = 12 - 8 * height(i / 48);
		return `${i ? 'L' : 'M'}${(2 + (i / 48) * 20).toFixed(1)} ${y.toFixed(1)}`;
	}).join('');
const FACE = 'M12 2a10 10 0 1 0 0 20a10 10 0 0 0 0-20M9 9h.01M15 9h.01';

/** Pictures that no icon has. They use the same square and the same line as the icons. */
export const WORD_PATHS: Record<string, string> = {
	major: `${FACE}M8 14s1.5 2 4 2s4-2 4-2`,
	minor: `${FACE}M8 16s1.5-2 4-2s4 2 4 2`,
	sine: wave((part) => Math.sin(1.5 * turn * part)),
	saw: 'M2 19L12 5V19L22 5V19',
	square: 'M2 19V5H9V19H16V5H22',
	organ: 'M4 20V9M9.3 20V4M14.6 20V6M20 20V11M2 21H22',
	strings: 'M2 6q5-3 10 0t10 0M2 12q5-3 10 0t10 0M2 18q5-3 10 0t10 0',
	noise: 'M2 12L4 6L6 17L8 9L10 20L12 4L14 15L16 8L18 18L20 10L22 13',
	echo: 'M3 3V21M9 7V17M15 9.5V14.5M21 11.5V12.5',
	wobble: wave((part) => Math.sin(3 * turn * part + 2 * Math.sin(turn * part))),
	lowpass: 'M2 7H10C16 7 17 12 20 20',
	highpass: 'M22 7H14C8 7 7 12 4 20',
	dirt: 'M2 12L4 5L6 8L8 5L10 8L12 12L14 19L16 16L18 19L20 16L22 12',
	crush: 'M2 12H5V7H8V4H11V8H14V14H17V20H20V15H22',
	ring: wave((part) => Math.sin(5 * turn * part) * Math.sin(turn * part))
};
