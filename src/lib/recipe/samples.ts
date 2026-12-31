/**
 * The recorded sounds that come with Bongo: the samples of Sonic Pi, in groups that a person can hear
 * a reason for. The engine package has the files. The browser gets a file at its first use.
 */
const namesIn = (text: string): string[] => text.trim().split(/\s+/);

export const SAMPLE_GROUPS = {
	drums: namesIn(`
		drum_bass_hard drum_bass_soft drum_cowbell drum_cymbal_closed drum_cymbal_hard
		drum_cymbal_open drum_cymbal_pedal drum_cymbal_soft drum_heavy_kick drum_roll
		drum_snare_hard drum_snare_soft drum_splash_hard drum_splash_soft drum_tom_hi_hard
		drum_tom_hi_soft drum_tom_lo_hard drum_tom_lo_soft drum_tom_mid_hard
		drum_tom_mid_soft sn_dolf sn_dub sn_generic sn_zome
	`),
	kicks: namesIn(`
		bd_808 bd_ada bd_boom bd_chip bd_fat bd_gas bd_haus bd_jazz bd_klub bd_mehackit
		bd_pure bd_sone bd_tek bd_zome bd_zum
	`),
	cymbals: namesIn(`
		hat_bdu hat_cab hat_cats hat_gem hat_gnu hat_gump hat_hier hat_len hat_mess hat_metal
		hat_noiz hat_psych hat_raw hat_sci hat_snap hat_star hat_tap hat_yosh hat_zan hat_zap
		hat_zild ride_tri ride_via
	`),
	tabla: namesIn(`
		tabla_dhec tabla_ghe1 tabla_ghe2 tabla_ghe3 tabla_ghe4 tabla_ghe5 tabla_ghe6
		tabla_ghe7 tabla_ghe8 tabla_ke1 tabla_ke2 tabla_ke3 tabla_na tabla_na_o tabla_na_s
		tabla_re tabla_tas1 tabla_tas2 tabla_tas3 tabla_te1 tabla_te2 tabla_te_m tabla_te_ne
		tabla_tun1 tabla_tun2 tabla_tun3
	`),
	hits: namesIn(`
		tbd_perc_blip tbd_perc_hat tbd_perc_tap_1 tbd_perc_tap_2
		perc_bell perc_bell2 perc_door perc_impact1 perc_impact2 perc_snap perc_snap2
		perc_swash perc_swoosh perc_till
	`),
	electric: namesIn(`
		elec_beep elec_bell elec_blip elec_blip2 elec_blup elec_bong elec_chime elec_cymbal
		elec_filt_snare elec_flip elec_fuzz_tom elec_hi_snare elec_hollow_kick elec_lo_snare
		elec_mid_snare elec_ping elec_plip elec_pop elec_snare elec_soft_kick elec_tick
		elec_triangle elec_twang elec_twip elec_wood
	`),
	bass: namesIn(`
		bass_dnb_f bass_drop_c bass_hard_c bass_hit_c bass_thick_c bass_trance_c bass_voxy_c
		bass_voxy_hit_c bass_woodsy_c
	`),
	tones: namesIn(`
		ambi_choir ambi_dark_woosh ambi_drone ambi_glass_hum ambi_glass_rub ambi_haunted_hum
		ambi_lunar_land ambi_piano ambi_sauna ambi_soft_buzz ambi_swoosh guit_e_fifths
		guit_e_slide guit_em9 guit_harmonics tbd_highkey_c4 tbd_pad_1 tbd_pad_2 tbd_pad_3
		tbd_pad_4 tbd_voctone
	`),
	robots: namesIn(`
		glitch_bass_g glitch_perc1 glitch_perc2 glitch_perc3 glitch_perc4 glitch_perc5
		glitch_robot1 glitch_robot2 mehackit_phone1 mehackit_phone2 mehackit_phone3
		mehackit_phone4 mehackit_robot1 mehackit_robot2 mehackit_robot3 mehackit_robot4
		mehackit_robot5 mehackit_robot6 mehackit_robot7
	`),
	loops: namesIn(`
		arovane_beat_a arovane_beat_b arovane_beat_c arovane_beat_d arovane_beat_e
		loop_3d_printer loop_amen loop_amen_full loop_breakbeat loop_compus loop_drone_g_97
		loop_electric loop_garzul loop_industrial loop_mehackit1 loop_mehackit2 loop_mika
		loop_perc1 loop_perc2 loop_safari loop_tabla loop_weirdo tbd_fxbed_loop
	`),
	odd: namesIn(`
		misc_burp misc_cineboom misc_crow vinyl_backspin vinyl_hiss vinyl_rewind vinyl_scratch
	`)
};
export type SampleGroup = keyof typeof SAMPLE_GROUPS;

/**
 * The name of a sound that a person added: "own:3-1f2e3d4c" is a recording, and "file:4-..." comes
 * from a file. The sound itself is only in the browser of that person, and never in the patch.
 */
const OWN = /^(?:own|file):(\d+)-[0-9a-f]+$/;
export type OwnKind = 'own' | 'file';
export const isOwn = (name: string | undefined): name is string => OWN.test(name ?? '');
export const ownNumber = (name: string): number => Number(OWN.exec(name)?.[1] ?? 0);
export const newOwnName = (kind: OwnKind, others: string[]): string =>
	`${kind}:${Math.max(0, ...others.map(ownNumber)) + 1}-${crypto.randomUUID().slice(0, 8)}`;

export const SAMPLE_GROUP_NAMES = Object.keys(SAMPLE_GROUPS) as SampleGroup[];

const GROUP_OF = new Map(
	SAMPLE_GROUP_NAMES.flatMap((group) => SAMPLE_GROUPS[group].map((name) => [name, group] as const))
);
/** Its tone is a C, so that it fits with the other sounds. */
export const FIRST_SAMPLE = 'elec_bell';

/** A line without a sound, or with a sound that this version does not have, gets the first one. */
export const sampleOf = (name: string | undefined): string =>
	name !== undefined && (GROUP_OF.has(name) || isOwn(name)) ? name : FIRST_SAMPLE;

export const groupOf = (name: string | undefined): SampleGroup | 'own' =>
	GROUP_OF.get(sampleOf(name)) ?? 'own';

const withoutPrefix = (name: string) => name.slice(name.indexOf('_') + 1);

/** The name for the screen: "drum_heavy_kick" is "heavy kick". The names are English, as the words are. */
export function sampleLabel(name: string | undefined): string {
	const sample = sampleOf(name);
	const short = withoutPrefix(sample);
	const group = SAMPLE_GROUPS[GROUP_OF.get(sample)!];
	const twins = group.filter((other) => withoutPrefix(other) === short);
	return (twins.length > 1 ? sample : short).replace(/([a-z])(\d+)$/, '$1 $2').replaceAll('_', ' ');
}
