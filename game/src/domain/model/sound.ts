import type { Soil } from "./scenery";

/** A sound by its name in the theme's book of sounds. */
export type SoundId = string;

/** What a sound is for, which the editor lists them by. */
export type SoundKind = "music" | "surroundings" | "camp" | "battle" | "steps" | "blows" | "voices" | "interface";

/** The sounds the game itself asks for at a moment of its own; a theme gives each. */
export type GameSound =
  | "click"
  | "refusal"
  | "parchment"
  | "stamp"
  | "quill"
  | "brush"
  | "wax-breaks"
  | "skin-lands"
  | "coins"
  | "board-driven"
  | "timber-lands"
  | "stone-lands"
  | "cloth-drawn"
  | "anvil"
  | "bell"
  | "heartbeat"
  | "soul-leaves"
  | "relic-lands"
  | "level-reached"
  | "slam"
  | "door-opens"
  | "door-shuts"
  | "order"
  | "round-drum"
  | "war-cry"
  | "fall"
  | "music-victory"
  | "music-defeat";

export interface SoundDefinition {
  readonly name: string;
  readonly kind: SoundKind;
  /** How loud it is beside the others, from 0 to 1. */
  readonly volume: number;
  /** The files it is played from: another one each time, so steps and blows don't tick like a clock. */
  readonly takes: readonly string[];
}

/** What a kind of weapon sounds like. */
export interface WeaponSounds {
  readonly name: string;
  /** Heard just before its blow lands. */
  readonly swing: SoundId | null;
  /** Heard as it shoots, before what it shoots lands. */
  readonly fires: SoundId | null;
  readonly hit: SoundId;
  readonly miss: SoundId | null;
  /** Heard where it does what it does only when asked to: a blow of its own as it hits, in place of `hit`, or a call such as a bell's. */
  readonly asked?: SoundId;
}

/** What a kind of body cries out. */
export interface VoiceSounds {
  readonly hurt: SoundId;
  readonly dies: SoundId;
}

/** A sound heard now and then, so many seconds apart, such as a crow. */
export interface StraySound {
  readonly sound: SoundId;
  readonly every: { readonly min: number; readonly max: number };
}

/** What is heard somewhere all the time: sounds that go round, each as loud as it is there (0 to 1), and strays. */
export interface Soundscape {
  readonly name: string;
  readonly beds: Readonly<Record<SoundId, number>>;
  readonly strays: readonly StraySound[];
}

/** What a battle opens to: heard as it does, and each time a fight begins in it. */
export interface BattleOpening {
  readonly battle: SoundId;
  readonly fight: SoundId;
}

/** Everything a theme is heard by. */
export interface SoundTheme {
  readonly sounds: Readonly<Record<GameSound, SoundDefinition>> & Readonly<Record<SoundId, SoundDefinition>>;
  /** The music played in turn at camp, and in battle. */
  readonly music: { readonly camp: readonly SoundId[]; readonly battle: readonly SoundId[] };
  /** What battles open to, one after another. */
  readonly openings: readonly BattleOpening[];
  readonly weapons: Readonly<Record<string, WeaponSounds>>;
  /** What a weapon sounds like that doesn't say. */
  readonly usualWeapon: string;
  /** The voice of a figure, by its id; anyone's when it has none of its own. */
  readonly voiceOf: (figureId: string | null) => VoiceSounds;
  readonly steps: Readonly<Record<Soil, SoundId>>;
  /** What is heard on each kind of place a battlefield may be, and on one that doesn't say. */
  readonly places: Readonly<Record<string, Soundscape>>;
  readonly usualPlace: string;
  readonly camp: Soundscape;
  /** What is heard besides at camp while a building goes up. */
  readonly buildingSite: readonly StraySound[];
  /** What is heard besides at camp while one of the enemy lies in a bed there by mistake. */
  readonly wrongPatient: readonly StraySound[];
  /** What a battlefield's scenery sounds like: water or blood that runs, anything that boils, and fires. */
  readonly scenery: { readonly running: SoundId; readonly boiling: SoundId; readonly burning: SoundId };
}
