/** A cut of a recording kept in `pipeline/sources/sounds/`: which one, from where to where in it (in seconds), and what is done to it. */
export interface Cut {
  readonly file: string;
  readonly from?: number;
  readonly to?: number;
  /** Seconds after the start of the sound at which this cut comes in. */
  readonly at?: number;
  /** Louder (above 0) or quieter than the sound's other cuts, in decibels, each being made equally loud first. */
  readonly gain?: number;
  /** An ffmpeg audio filter, such as one that takes the hiss off. */
  readonly filter?: string;
}

/** A sound the game plays once: its cuts laid over one another, the silence round them taken off. */
export interface Shot {
  readonly kind: "shot";
  readonly cuts: readonly Cut[];
  readonly fadeOut?: number;
  readonly fadeIn?: number;
}

/** A sound that goes round without a seam: its end is melted into its start. */
export interface Loop {
  readonly kind: "loop";
  readonly cuts: readonly Cut[];
}

/** A piece of music, in stereo. */
export interface Music {
  readonly kind: "music";
  readonly cuts: readonly [Cut];
  readonly fadeOut?: number;
}

export type Recipe = Shot | Loop | Music;

const shot = (...cuts: Cut[]): Shot => ({ kind: "shot", cuts });
const fading = (fadeOut: number, ...cuts: Cut[]): Shot => ({ kind: "shot", cuts, fadeOut });
const loop = (...cuts: Cut[]): Loop => ({ kind: "loop", cuts });
/** One sound for each of several files. */
const each = (...files: string[]): Shot[] => files.map((file) => shot({ file }));
/** One sound for each stretch of one long recording. */
const stretches = (file: string, ...times: (readonly [from: number, to: number])[]): Shot[] => times.map(([from, to]) => shot({ file, from, to }));

/** Played slower, so lower and longer: a grown beast out of a small one. */
const slowed = (rate: number) => `asetrate=48000*${rate},aresample=48000`;
/** A door of thick boards on iron hinges, out of an ordinary one. */
const heavyDoor = (file: string): Shot => shot({ file, filter: slowed(0.8) });
/** Less of the deepest rumble, which a laptop's loudspeakers can't play, so that the rest of a dark piece is heard on them too. */
const LESS_RUMBLE = "highpass=f=45,bass=g=-10:f=170:w=0.6";
/** A piece of music slowed to this part of its pace, which makes it lower, heavier and more hopeless, dying away at its end. */
const dirge = (rate: number, fadeOut: number, cut: Cut): Music => ({ kind: "music", cuts: [{ ...cut, filter: `${slowed(rate)},${LESS_RUMBLE}` }], fadeOut });
/** Heard from far off, over the hills: dull, and echoing. */
const FAR_OFF = "highpass=f=180,lowpass=f=1100,aecho=0.8:0.7:180|340|610:0.5|0.35|0.22,apad=pad_dur=1.2";

const WOMAN = "woman-groans/groans.ogg";
const MAN = "man-grunts/grunts.opus";
const GUN = "gunshots/black-powder.flac";
const LONGBOW = "bows/longbow-shoot.flac";
const CROSSBOW = "bows/crossbow-shoot.flac";
const ARROW = "bows/arrow-pass.flac";
const BOLT = "bows/bolt-pass.flac";
const PLANKS = "workshop/wood-hammering.flac";
const DRIPS = "drips/basement.flac";
const CROWS = "crows/crows.ogg";
const DRUMS = "war-drums/horde.opus";

const drum = (at: number, gain: number): Cut => ({ file: DRUMS, from: 0, to: 0.9, at, gain, filter: "afade=t=out:st=0.15:d=0.75" });
/** The hum of the room the bows were recorded in, taken off. */
const NO_HUM = "highpass=f=320,highpass=f=320";
/** A string let go, slapping against its bow, and what it shoots rushing off through the air. */
const loosed = (string: Cut, rushing: Cut): Shot => fading(0.15, { filter: NO_HUM, ...string }, { filter: "highpass=f=250", gain: -4, ...rushing });
/** One breath of a sleeper far larger than people: in, rattling, and out again, softer. */
const snore = (rate: number): Shot => fading(0.4, { file: "beasts/snore_02.ogg", filter: slowed(rate) }, { file: "beasts/snore.ogg", at: 1.05 / rate, gain: -8, filter: slowed(rate) });
const PENCIL = "writing/pencil-write.flac";
/** A pencil's strokes without their dull part: a hard, thin quill on parchment. */
const scratched = (from: number, to: number): Shot => ({ ...fading(0.06, { file: PENCIL, from, to, filter: "highpass=f=900,treble=g=4:f=4500" }), fadeIn: 0.01 });
/** The same strokes, slow and without their hard part: wet hair over parchment. */
const brushed = (from: number, to: number): Shot => ({ ...fading(0.2, { file: PENCIL, from, to, filter: `${slowed(0.5)},highpass=f=260,lowpass=f=1500` }), fadeIn: 0.12 });
/** Seconds that a seal's wax cracks before it falls apart, as it is seen to (`WHEN` in the map's `sealBreaking.ts`). */
const WAX_CRACKS = 1.05;
/** Old wax: small dry cracks that come ever closer, dull as nothing in it rings, until all of it gives at once. */
const waxed = (small: readonly number[], last: number): Shot =>
  fading(
    0.2,
    ...[0, 0.24, 0.43, 0.58, 0.71, 0.82, 0.91].map((at, index): Cut => ({ file: `bones/${small[index % small.length]}.ogg`, at, gain: -15 + index * 1.2, filter: `${slowed(1.3)},highpass=f=300,lowpass=f=3800` })),
    { file: `bones/${last}.ogg`, at: WAX_CRACKS, gain: -4, filter: `${slowed(0.85)},lowpass=f=3200` },
    { file: "flesh/item_stone_01.ogg", at: WAX_CRACKS + 0.01, gain: -5, filter: "lowpass=f=2800" },
  );
/**
 * An empty pan that goes boing: the blow, then what rings on after it, lower, as loud for a good while as it was at first, and wobbling as a spring does.
 * `rate` is how deep it is, `wobbles` how many times a second.
 */
const boing = (pan: string, blow: string, rate: number, wobbles: number): Shot =>
  fading(
    0.5,
    { file: `pans/${pan}.flac` },
    { file: `blows/${blow}.flac`, gain: -6 },
    {
      file: `pans/${pan}.flac`,
      to: 0.7,
      at: 0.01,
      gain: 4,
      filter: `${slowed(rate)},highpass=f=140,lowpass=f=1500,volume='exp(4.8*min(t,0.8))':eval=frame,vibrato=f=${wobbles}:d=0.85,volume='exp(-1.6*t)':eval=frame`,
    },
  );
const HEART = "heart/heartbeat-slow.flac";
/**
 * One of the two blows of a heart's beat as it is heard from inside the body, so deep (`rate`) and so long: it swells for a moment,
 * as a blow that begins at once is heard as a tick, and has overtones enough for a laptop's loudspeakers, which play nothing so deep.
 */
const heartblow = (rate: number, seconds: number, at: number, gain: number): Cut => ({
  file: HEART,
  from: 0.295,
  to: 0.55,
  at,
  gain,
  filter: `${slowed(rate)},highpass=f=50,afade=t=in:d=0.02,afade=t=out:st=${seconds * 0.35}:d=${seconds * 0.65},equalizer=f=150:width_type=q:w=1:g=8,volume=16dB,asoftclip=type=tanh,lowpass=f=500,lowpass=f=500`,
});
/** When a title of a battle's opening slams down, after it is first shown (`battleSplash.css`): what it opens to lands with it. */
const TITLE_SLAMS = 0.42;
/** Seconds from one stroke of the great bell to the next, as its recording was made. */
const STROKE = 1.34;
/** The great bell tolling, slowed to be heavier still, each stroke dying away faster than it did under a clapper that never rests. */
const toll = (from: number, to: number): Cut => ({ file: "bells/martinus.ogg", from, to, at: TITLE_SLAMS - 0.02, filter: `volume='0.3+0.7*exp(-2.4*mod(t,${STROKE}))':eval=frame,${slowed(0.62)},lowpass=f=3200` });
const chant = (from: number, to: number, gain: number): Cut => ({ file: "music/catacombs-chanting.ogg", from, to, gain, filter: `${slowed(0.86)},${LESS_RUMBLE}` });
/** One deep blow, which swells for a moment before it lands with the title. */
const deepBlow = (file: string): Cut => ({ file, at: 0.12, filter: "highpass=f=40,bass=g=-8:f=150:w=0.6" });

/** Everything the game plays, by its sound's name: a sound with several takes plays another each time, so steps and blows don't tick like a clock. */
export const RECIPES: Readonly<Record<string, readonly Recipe[]>> = {
  "music-camp-silence": [dirge(0.8, 8, { file: "music/cold-silence.ogg", to: 160 })],
  "music-camp-chant": [dirge(0.72, 5, { file: "music/catacombs-chanting.ogg" })],
  "music-camp-confined": [dirge(1, 4, { file: "music/confined-spaces.ogg" })],
  "music-camp-prelude": [dirge(0.7, 6, { file: "music/prelude.ogg" })],
  "music-camp-castle": [dirge(0.7, 5, { file: "music/dark-castle.opus" })],
  "music-camp-gongs": [dirge(0.7, 10, { file: "music/ambient-creepy.mp3", to: 140 })],
  "music-camp-organ": [dirge(0.7, 6, { file: "music/horror-cliche.mp3" })],
  "music-camp-aftermath": [dirge(0.8, 5, { file: "music/aftermath.mp3" })],
  "music-camp-shadows": [dirge(0.9, 8, { file: "music/when-the-shadows-gather.ogg" })],
  "music-battle-apocalypse": [dirge(0.85, 4, { file: "music/apocalypse.ogg" })],
  "music-battle-ancient-evil": [dirge(0.85, 4, { file: "music/ancient-evil-awakens.ogg" })],
  "music-battle-catacombs": [dirge(0.72, 4, { file: "music/catacombs.ogg" })],
  "music-battle-streets": [dirge(0.7, 6, { file: "music/night-of-the-streets.mp3" })],
  "music-battle-temple": [dirge(0.8, 5, { file: "music/hidden-temple.opus" })],
  "music-battle-confrontation": [dirge(0.7, 5, { file: "music/the-confrontation.opus" })],
  "music-battle-hunted": [dirge(0.8, 5, { file: "music/where-is-he.opus" })],
  "music-battle-wasteland": [dirge(0.9, 10, { file: "music/horror-atmosphere.opus", from: 214, to: 312 })],
  "music-battle-trepidation": [dirge(0.8, 6, { file: "music/trepidation.opus" })],
  // One heavy chord and what is left of it, or slow strokes: whoever wins in hell has nothing to cheer.
  "music-victory": [
    dirge(0.8, 5, { file: "music/ancient-evil-awakens.ogg", from: 31, to: 42 }),
    dirge(0.8, 4, { file: "music/hunted-by-the-evil.opus", to: 10.4 }),
  ],
  // A bell tolls, or low strings give up.
  "music-defeat": [
    dirge(0.6, 6, { file: "music/defeat.mp3", to: 12 }),
    dirge(0.9, 6, { file: "music/death-to-the-king.opus", to: 16.9 }),
  ],

  "ambience-wind": [loop({ file: "wind/wind.opus", from: 1, to: 31 })],
  "ambience-hell": [loop({ file: "wind/wind.opus", from: 32, to: 52, filter: slowed(0.7) }, { file: "rumble/low-rumbling.mp3", to: 21.5, gain: -3, filter: "lowpass=f=260" })],
  "ambience-cave": [loop({ file: "cave/dungeon.ogg", from: 0, to: 46 })],
  "ambience-stream": [loop({ file: "water/flowing.ogg" })],
  "ambience-boiling": [loop({ file: "water/boiling.ogg" })],
  "ambience-fire": [loop({ file: "fire/fireplace.opus", filter: "highpass=f=140" })],
  "ambience-rain": [loop({ file: "rain/rain.ogg", from: 0, to: 32 })],

  crow: [
    { ...fading(0.4, { file: CROWS, from: 0, to: 3 }), fadeIn: 0.1 },
    { ...fading(0.4, { file: CROWS, from: 3, to: 6.1 }), fadeIn: 0.2 },
    { ...fading(0.4, { file: CROWS, from: 6.1, to: 9.3 }), fadeIn: 0.2 },
  ],
  drip: stretches(DRIPS, [1.1, 1.8], [2.25, 2.85], [5.5, 5.8], [8.25, 8.8], [15.6, 15.9]),
  wail: [
    fading(1, { file: WOMAN, from: 4.98, to: 6.06, filter: FAR_OFF }),
    fading(1, { file: WOMAN, from: 11.7, to: 12.5, filter: FAR_OFF }),
    fading(1, { file: MAN, from: 14.48, to: 15.98, filter: FAR_OFF }),
    fading(1, { file: MAN, from: 47.42, to: 48.76, filter: FAR_OFF }),
  ],

  click: each("household/bookPlace1.ogg", "household/bookPlace2.ogg", "household/bookPlace3.ogg"),
  refusal: each("wood/wood_hammer_01.ogg", "wood/wood_hammer_02.ogg"),
  parchment: each("household/bookFlip2.ogg", "household/bookFlip3.ogg"),
  // A block of wood comes down hard on a sheet that lies on a table, and that shakes.
  stamp: [1, 2].map((take) => fading(0.12, { file: `wood/wood_hammer_0${take}.ogg`, filter: slowed(0.72) }, { file: `household/bookPlace${take}.ogg`, at: 0.01, gain: 2, filter: slowed(0.85) }, { file: "falls/stomp_01.ogg", at: 0.01, gain: -4, filter: "lowpass=f=900" })),
  quill: [scratched(0, 0.29), scratched(0.21, 0.5), scratched(0.65, 0.9), scratched(0.9, 1.18)],
  brush: [brushed(0, 0.29), brushed(0.21, 0.5), brushed(0.65, 0.9), brushed(0.9, 1.18)],
  // A long, hard stick stood on earth: a dry knock, and the ground under it.
  "stick-set-down": ["wood/wood_hit_01.ogg", "wood/wood_hit_03.ogg", "wood/wood_hit_05.ogg"].map((file, take) => fading(0.1, { file, filter: `${slowed(0.85)},highpass=f=220` }, { file: `steps/SandL${take + 1}.flac`, at: 0.01, gain: -7 })),
  "wax-breaks": [waxed([1, 4, 2, 6], 5), waxed([6, 2, 9, 4], 8)],
  // A stiff skin comes down on a table.
  "skin-lands": ["bookFlip2", "bookFlip3"].map((flip, take) => fading(0.2, { file: `household/${flip}.ogg`, filter: `${slowed(0.62)},lowpass=f=4200` }, { file: `household/bookPlace${take + 1}.ogg`, at: 0.02, gain: 2, filter: slowed(0.7) }, { file: "falls/stomp_01.ogg", at: 0.03, gain: -9, filter: "lowpass=f=700" })),
  coins: each("coins/item_coins_01.ogg", "coins/item_coins_02.ogg", "coins/item_coins_03.ogg"),

  hammering: stretches(PLANKS, [0.15, 2.2], [3.95, 6], [6.1, 7.75]),
  sawing: [{ ...fading(0.3, { file: "wood/saw.ogg" }), fadeIn: 0.15 }],
  "board-driven": [
    shot({ file: "wood/wood_hammer_01.ogg", filter: slowed(0.8) }, { file: "wood/wood_hit_01.ogg", gain: -6 }),
    shot({ file: "wood/wood_hammer_02.ogg", filter: slowed(0.8) }, { file: "wood/wood_hit_03.ogg", gain: -6 }),
    shot({ file: "wood/wood_hammer_01.ogg", filter: slowed(0.7) }, { file: "wood/wood_hit_05.ogg", gain: -6 }),
    shot({ file: "wood/wood_hammer_02.ogg", filter: slowed(0.9) }, { file: "wood/wood_hit_01.ogg", gain: -8 }),
  ],
  "timber-lands": ["wood/wood_hit_01.ogg", "wood/wood_hit_03.ogg", "wood/wood_hit_05.ogg"].map((file) => shot({ file, filter: slowed(0.55) }, { file: "falls/stomp_01.ogg", at: 0.01, gain: -5 })),
  "stone-lands": [
    shot({ file: "flesh/item_stone_01.ogg", filter: slowed(0.45) }, { file: "falls/stomp_01.ogg", at: 0.02, gain: -3, filter: slowed(0.8) }),
    shot({ file: "flesh/item_stone_02.ogg", filter: slowed(0.45) }, { file: "falls/stomp_01.ogg", at: 0.02, gain: -3, filter: slowed(0.7) }),
    shot({ file: "flesh/item_stone_01.ogg", filter: slowed(0.38) }, { file: "falls/stomp_01.ogg", at: 0.03, gain: -4, filter: slowed(0.65) }),
  ],
  "cloth-drawn": ["swings/swish-1.flac", "swings/swish-4.flac", "swings/swish-9.flac"].map((file, take) => fading(0.15, { file, filter: `${slowed(0.24)},lowpass=f=1600` }, { file: `household/bookFlip${take === 1 ? 3 : 2}.ogg`, at: 0.05, gain: -5, filter: slowed(0.6) })),
  anvil: [fading(0.4, { file: "anvil/forger.ogg" })],
  snoring: [snore(0.6), snore(0.52)],
  bell: [fading(0.8, { file: "bells/bell_01.ogg" })],

  "step-soft": each("steps/SandL1.flac", "steps/SandR1.flac", "steps/SandL2.flac", "steps/SandR2.flac", "steps/SandL3.flac", "steps/SandR3.flac"),
  "step-stone": each("steps/StoneL1.flac", "steps/StoneR1.flac", "steps/StoneL2.flac", "steps/StoneR2.flac", "steps/StoneL3.flac", "steps/StoneR3.flac"),
  "step-ice": each("steps/ice_01.flac", "steps/ice_02.flac", "steps/ice_03.flac", "steps/ice_04.flac"),
  "step-wet": each("steps/footstep_wet_01.ogg", "steps/footstep_wet_02.ogg", "steps/footstep_wet_03.ogg"),

  "swing-light": ["swings/swish-10.flac", "swings/swish-11.flac", "swings/swish-12.flac", "swings/swish-13.flac"].map((file) => shot({ file, filter: slowed(0.65) })),
  "swing-heavy": ["swings/swish-1.flac", "swings/swish-4.flac", "swings/swish-9.flac"].map((file) => shot({ file, filter: slowed(0.42) })),

  "hit-blade": [
    shot({ file: "household/knifeSlice.ogg" }, { file: "flesh/slime_04.ogg", gain: -3 }),
    shot({ file: "household/knifeSlice2.ogg" }, { file: "flesh/slime_09.ogg", gain: -3 }),
    shot({ file: "household/chop.ogg" }, { file: "flesh/slime_15.ogg", gain: -3 }),
    shot({ file: "household/knifeSlice.ogg" }, { file: "flesh/slime_16.ogg", gain: -2 }),
  ],
  "hit-heavy": [
    shot({ file: "blows/hit21.flac" }, { file: "flesh/slime_09.ogg", at: 0.02, gain: -2 }, { file: "household/chop.ogg", gain: -4 }),
    shot({ file: "blows/hit24.flac" }, { file: "flesh/slime_15.ogg", at: 0.02, gain: -2 }, { file: "household/chop.ogg", gain: -4 }),
    shot({ file: "blows/hit33.flac" }, { file: "flesh/slime_04.ogg", at: 0.02, gain: -2 }, { file: "household/chop.ogg", gain: -4 }),
  ],
  "hit-blunt": each("blows/hit19.flac", "blows/hit21.flac", "blows/hit24.flac", "blows/hit33.flac"),
  "hit-pan": [
    shot({ file: "pans/clang-08.flac" }, { file: "blows/hit19.flac", gain: -5 }),
    shot({ file: "pans/clang-10.flac" }, { file: "blows/hit21.flac", gain: -5 }),
    shot({ file: "pans/clang-21.flac" }, { file: "blows/hit24.flac", gain: -5 }),
    shot({ file: "pans/clang-26.flac" }, { file: "blows/hit33.flac", gain: -5 }),
  ],
  boing: [boing("clang-10", "hit21", 0.5, 8), boing("clang-26", "hit33", 0.46, 9.5), boing("clang-08", "hit19", 0.55, 7), boing("clang-10", "hit24", 0.62, 11)],
  "hit-bell": [
    shot({ file: "bells/bell_01.ogg" }, { file: "blows/hit19.flac", gain: -5 }),
    shot({ file: "bells/bell_03.ogg" }, { file: "blows/hit24.flac", gain: -5 }),
  ],
  "bell-rung": [
    // Swung to and fro three times, never quite evenly.
    fading(0.6, { file: "bells/bell_01.ogg" }, { file: "bells/bell_01.ogg", at: 0.27, gain: -2 }, { file: "bells/bell_01.ogg", at: 0.52, gain: -1 }),
    fading(0.6, { file: "bells/bell_01.ogg" }, { file: "bells/bell_01.ogg", at: 0.24, gain: -1 }, { file: "bells/bell_01.ogg", at: 0.53, gain: -3 }),
  ],
  "hit-shot": [shot({ file: "flesh/slime_04.ogg" }), shot({ file: "flesh/slime_16.ogg" })],
  shot: [
    fading(0.35, { file: GUN, from: 0.12, to: 0.8 }),
    fading(0.35, { file: GUN, from: 0.82, to: 1.5 }),
    fading(0.35, { file: GUN, from: 2.24, to: 2.9 }),
    fading(0.35, { file: GUN, from: 2.92, to: 3.46 }),
  ],
  "bow-shot": [
    loosed({ file: LONGBOW, from: 0.1, to: 0.42 }, { file: ARROW, from: 0.51, to: 1.02 }),
    loosed({ file: LONGBOW, from: 0.77, to: 1.1 }, { file: ARROW, from: 1.12, to: 1.62 }),
    loosed({ file: LONGBOW, from: 1.25, to: 1.6 }, { file: ARROW, from: 2.18, to: 2.7 }),
  ],
  "crossbow-shot": [
    loosed({ file: CROSSBOW, from: 0.32, to: 0.75 }, { file: BOLT, from: 0.55, to: 1 }),
    loosed({ file: CROSSBOW, from: 1.41, to: 1.85 }, { file: BOLT, from: 1.41, to: 1.86 }),
    loosed({ file: CROSSBOW, from: 2.49, to: 2.9 }, { file: BOLT, from: 2.33, to: 2.78 }),
  ],
  "miss-blade": each("clashes/sword_clash.1.ogg", "clashes/sword_clash.3.ogg", "clashes/sword_clash.5.ogg", "clashes/sword_clash.8.ogg"),
  "miss-blunt": each("wood/wood_hit_01.ogg", "wood/wood_hit_03.ogg", "wood/wood_hit_05.ogg"),
  "miss-shot": each("flesh/item_stone_01.ogg", "flesh/item_stone_02.ogg"),

  "woman-hurt": stretches(WOMAN, [0.48, 1.12], [2.08, 2.7], [3.7, 4.12], [7.32, 8.1], [9.36, 10.3]),
  "woman-dies": [...stretches("woman-groans/scream.ogg", [0.6, 1.4]), ...stretches(WOMAN, [4.94, 6.1])],
  "man-hurt": stretches(MAN, [6.92, 7.36], [8.34, 9.1], [29.84, 30.3], [38.8, 39.34], [40.38, 41.02]),
  "man-dies": stretches(MAN, [0.48, 1.82], [35.96, 37.2], [47.38, 48.8]),
  "bones-hurt": [
    shot({ file: "bones/0.ogg" }, { file: "bones/3.ogg", at: 0.05 }, { file: "bones/6.ogg", at: 0.11 }),
    shot({ file: "bones/2.ogg" }, { file: "bones/5.ogg", at: 0.06 }, { file: "bones/8.ogg", at: 0.1 }),
    shot({ file: "bones/1.ogg" }, { file: "bones/9.ogg", at: 0.04 }, { file: "bones/4.ogg", at: 0.12 }),
  ],
  "bones-die": [shot({ file: "bones/collapse.flac" }, { file: "bones/2.ogg", at: 0.1 }, { file: "bones/5.ogg", at: 0.28 }, { file: "bones/8.ogg", at: 0.5, gain: -4 })],
  "demon-hurt": [
    shot({ file: "beasts/Monster-1.flac", filter: slowed(0.85) }),
    shot({ file: "beasts/Monster-3.flac", filter: slowed(0.85) }),
    shot({ file: "beasts/Monster-5.flac", filter: slowed(0.85) }),
  ],
  "demon-dies": each("beasts/roar_05.ogg", "beasts/roar_06.ogg"),
  "hound-hurt": each("beasts/dog-growl.flac", "beasts/dog-grumble.flac", "beasts/dog-snarl.flac"),
  "hound-dies": [fading(0.3, { file: "beasts/dog-snarl.flac", filter: slowed(0.72) })],
  fall: [
    shot({ file: "falls/boots-leather-jump-01.flac" }, { file: "falls/stomp_01.ogg", gain: -3 }),
    shot({ file: "falls/boots-leather-jump-02.flac" }, { file: "falls/stomp_01.ogg", gain: -5 }),
  ],
  order: each("falls/boots-leather-jump-01.flac", "falls/boots-leather-jump-02.flac", "falls/boots-leather-jump-03.flac"),

  "round-drum": [fading(0.5, drum(0, 0), drum(0.42, -4))],
  // Lub-dub: a deep blow and a shorter, higher one, nearly as loud and close behind, so that they are heard as two of one beat however fast it races (`heart.ts`).
  heartbeat: [shot(heartblow(0.85, 0.2, 0, 0), heartblow(1.1, 0.14, 0.2, -2.5))],
  "soul-leaves": [
    { ...fading(1.1, { file: "wind/wind.opus", from: 36, to: 38.4, filter: `${slowed(0.8)},highpass=f=300` }, { file: MAN, from: 14.48, to: 15.98, at: 0.3, gain: -7, filter: `${slowed(0.7)},${FAR_OFF}` }), fadeIn: 0.5 },
  ],
  "relic-lands": [
    shot({ file: "wood/wood_hit_01.ogg" }, { file: "coins/item_coins_02.ogg", at: 0.03, gain: -9 }),
    shot({ file: "wood/wood_hit_03.ogg" }, { file: "coins/item_coins_03.ogg", at: 0.03, gain: -9 }),
  ],
  "level-reached": [
    { ...fading(1.6, { file: "music/catacombs-chanting.ogg", from: 9, to: 12.4, filter: slowed(0.9) }, { file: "bells/bell_03.ogg", at: 0.5, gain: -8, filter: `${slowed(0.6)},lowpass=f=1500` }), fadeIn: 0.45 },
  ],
  "door-opens": [heavyDoor("household/doorOpen_1.ogg"), heavyDoor("household/doorOpen_2.ogg")],
  "door-shuts": [heavyDoor("household/doorClose_1.ogg"), heavyDoor("household/doorClose_2.ogg"), heavyDoor("household/doorClose_4.ogg")],
  // Iron and bronze on planks as thick as an arm, with the whole gate shaking behind them.
  "gate-struck": ["wood/wood_hit_01.ogg", "wood/wood_hit_03.ogg", "wood/wood_hit_05.ogg", "wood/wood_hammer_01.ogg"].map((file, take) => fading(0.3, { file, filter: slowed(0.42 + take * 0.03) }, { file: "falls/stomp_01.ogg", at: 0.01, gain: -3, filter: slowed(0.7) }, { file: "household/doorClose_4.ogg", at: 0.03, gain: -7, filter: slowed(0.5) })),
  // Its hinges give first; as long as it takes to fall (`brokenGate.ts`), and then all of it lands.
  "gate-falls": [
    fading(
      1.4,
      { file: "household/doorOpen_2.ogg", gain: 1, filter: slowed(0.38) },
      { file: "wood/wood_hit_05.ogg", gain: -2, filter: slowed(0.4) },
      { file: "wood/wood_hit_01.ogg", at: 1.1, filter: slowed(0.3) },
      { file: "wood/wood_hit_03.ogg", at: 1.22, gain: -2, filter: slowed(0.34) },
      { file: "falls/stomp_01.ogg", at: 1.1, gain: 2, filter: slowed(0.5) },
      drum(1.1, 0),
    ),
  ],
  slam: [fading(0.6, drum(0, 0), { file: DRUMS, from: 0, to: 0.9, gain: 1, filter: slowed(0.55) })],
  "war-cry": [{ ...fading(1.4, { file: "crowd/shouting.ogg", from: 0.1, to: 3.8 }), fadeIn: 0.1 }],
  "far-shout": [fading(0.8, { file: "crowd/shouting.ogg", from: 0.1, to: 1.7, filter: FAR_OFF })],
  // What battles open to, in turn, each with a drum as the title lands.
  "opening-bell": [fading(0.7, toll(20.29, 22.82), drum(TITLE_SLAMS, -3))],
  "fight-bell": [fading(1.4, toll(25.34, 26.74), drum(TITLE_SLAMS, -4))],
  "opening-damned": [{ ...fading(1.2, chant(9, 12.6, 0), drum(TITLE_SLAMS, 0), drum(TITLE_SLAMS + 1.4, -5)), fadeIn: 0.25 }],
  "fight-damned": [{ ...fading(1.2, chant(12.6, 15, -2), drum(TITLE_SLAMS, 0)), fadeIn: 0.25 }],
  "opening-blow": [fading(1, deepBlow("horror/mid-8.flac"), { file: "horror/mid-19.flac", gain: -7, filter: slowed(0.8) }, drum(TITLE_SLAMS, 0))],
  "fight-blow": [fading(1, deepBlow("horror/mid-3.flac"), drum(TITLE_SLAMS, 0))],
};
