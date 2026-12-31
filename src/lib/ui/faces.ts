/** What a box looks like. The recipe decides it, so a box that changes its recipe changes its face. */
import type { LucideIcon } from '@lucide/svelte';
import ArrowLeftRight from '@lucide/svelte/icons/arrow-left-right';
import AudioLines from '@lucide/svelte/icons/audio-lines';
import AudioWaveform from '@lucide/svelte/icons/audio-waveform';
import CassetteTape from '@lucide/svelte/icons/cassette-tape';
import CircleDot from '@lucide/svelte/icons/circle-dot';
import Dices from '@lucide/svelte/icons/dices';
import Disc from '@lucide/svelte/icons/disc-3';
import Drum from '@lucide/svelte/icons/drum';
import Footprints from '@lucide/svelte/icons/footprints';
import Grid from '@lucide/svelte/icons/layout-grid';
import Metronome from '@lucide/svelte/icons/metronome';
import PackageOpen from '@lucide/svelte/icons/package-open';
import Piano from '@lucide/svelte/icons/piano';
import Shuffle from '@lucide/svelte/icons/shuffle';
import Wand from '@lucide/svelte/icons/wand-sparkles';
import type { Box } from '../patch/patch.ts';
import { parseLine } from '../recipe/line.ts';
import { findWord, type Category } from '../recipe/words.ts';

const BY_WORD: Record<string, LucideIcon> = {
	keys: Piano,
	metro: Metronome,
	steps: Footprints,
	beat: Grid,
	chance: Dices,
	random: Dices,
	kick: CircleDot,
	snare: Drum,
	hat: Disc,
	sample: CassetteTape,
	echo: AudioLines,
	pingpong: ArrowLeftRight
};
const BY_CATEGORY: Record<Category, LucideIcon> = {
	'make-notes': Metronome,
	'change-notes': Shuffle,
	'make-sound': AudioWaveform,
	'change-sound': Wand
};

/** The first word that this version knows decides the icon, but a rhythm or a row is more than its clock. */
export function iconOf(lines: string[]): LucideIcon {
	const names = lines.map((line) => parseLine(line).word);
	const row = names.find((name) => name === 'beat' || name === 'steps');
	if (row) return BY_WORD[row];
	for (const name of names) {
		const word = findWord(name);
		if (word) return BY_WORD[name] ?? BY_CATEGORY[word.category];
	}
	return PackageOpen;
}

const words = (box: Pick<Box, 'lines'>) => box.lines.map(({ text }) => parseLine(text).word);

export const hasKeys = (box: Pick<Box, 'lines'>) => words(box).includes('keys');

export type DrumName = 'kick' | 'snare' | 'hat';

/** A box is a drum when a drum is its first word. You can then hit it. */
export function drumOf(box: Pick<Box, 'lines'>): DrumName | null {
	const first = words(box).find((name) => findWord(name));
	return first === 'kick' || first === 'snare' || first === 'hat' ? first : null;
}
