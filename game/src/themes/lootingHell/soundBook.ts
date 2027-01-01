import type { SoundDefinition, SoundId, SoundKind, Soundscape, StraySound, WeaponSounds } from "../../domain/model/sound";

/** A sound without the files it is played from: its name, what it is for and how loud it is beside the others. */
export type SoundEntry = Omit<SoundDefinition, "takes">;

/** The sounds of one kind: each one's name, and how loud it is beside the others. */
function kind<Id extends SoundId>(of: SoundKind, sounds: Readonly<Record<Id, readonly [name: string, volume: number]>>): Readonly<Record<Id, SoundEntry>> {
  const listed = Object.entries<readonly [string, number]>(sounds).map(([id, [name, volume]]) => [id, { name, kind: of, volume }]);
  return Object.fromEntries(listed) as Record<Id, SoundEntry>;
}

const MUSIC = kind("music", {
  "music-camp-silence": ["Cold silence", 0.5],
  "music-camp-chant": ["Chant in the catacombs", 0.45],
  "music-camp-confined": ["Confined spaces", 0.5],
  "music-camp-prelude": ["Prelude", 0.5],
  "music-camp-castle": ["Dark castle", 0.5],
  "music-camp-gongs": ["Gongs", 0.5],
  "music-camp-organ": ["Low organ", 0.45],
  "music-camp-aftermath": ["Aftermath", 0.45],
  "music-camp-shadows": ["When the shadows gather", 0.5],
  "music-battle-apocalypse": ["Apocalypse", 0.5],
  "music-battle-ancient-evil": ["Ancient evil awakens", 0.5],
  "music-battle-catacombs": ["Catacombs", 0.5],
  "music-battle-streets": ["Night of the streets", 0.5],
  "music-battle-temple": ["Hidden temple", 0.5],
  "music-battle-confrontation": ["The confrontation", 0.5],
  "music-battle-hunted": ["Hunted", 0.5],
  "music-battle-wasteland": ["Wasteland", 0.5],
  "music-battle-trepidation": ["Trepidation", 0.5],
  "music-victory": ["Victory", 0.7],
  "music-defeat": ["Defeat", 0.7],
});

const SURROUNDINGS = kind("surroundings", {
  "ambience-wind": ["Wind", 0.35],
  "ambience-hell": ["Hell's wind", 0.4],
  "ambience-cave": ["Cave", 0.6],
  "ambience-stream": ["Stream", 0.3],
  "ambience-boiling": ["Boiling", 0.3],
  "ambience-fire": ["Fire", 0.35],
  // Ready for the first place it rains in.
  "ambience-rain": ["Rain", 0.5],
  crow: ["Crows", 0.18],
  drip: ["Dripping water", 0.25],
  wail: ["Wails of the damned", 0.16],
});

const CAMP = kind("camp", {
  coins: ["Coins", 0.45],
  parchment: ["Parchment", 0.5],
  stamp: ["A stamp comes down", 0.7],
  quill: ["A quill draws", 0.22],
  brush: ["A brush paints", 0.2],
  "stick-set-down": ["A measuring stick is set down", 0.35],
  "wax-breaks": ["A seal breaks", 0.4],
  "skin-lands": ["The folded map comes down", 0.45],
  hammering: ["Hammering", 0.3],
  sawing: ["Sawing", 0.15],
  "board-driven": ["A board is knocked on", 0.3],
  "timber-lands": ["A beam lands, or something large is thrown down", 0.35],
  "stone-lands": ["Stone grinds", 0.4],
  "cloth-drawn": ["A tent's cloth is drawn", 0.35],
  anvil: ["A building done", 0.4],
  snoring: ["Somebody large sleeps well", 0.3],
});

const BATTLE = kind("battle", {
  "opening-bell": ["Battle opens: a bell", 0.8],
  "fight-bell": ["A fight begins: a bell", 0.6],
  "opening-damned": ["Battle opens: the damned", 0.8],
  "fight-damned": ["A fight begins: the damned", 0.6],
  "opening-blow": ["Battle opens: a deep blow", 0.8],
  "fight-blow": ["A fight begins: a deep blow", 0.6],
  "war-cry": ["War cry", 0.5],
  "far-shout": ["Others have heard the fight", 0.45],
  "round-drum": ["A new round", 0.5],
  order: ["They set out", 0.4],
  fall: ["A body falls", 0.6],
  heartbeat: ["A heart beats once", 1],
  "soul-leaves": ["A soul leaves", 0.45],
  "relic-lands": ["A thing is taken up, thrown down or dropped", 0.5],
  "level-reached": ["A new level", 0.4],
  "door-opens": ["A door opens", 0.45],
  "door-shuts": ["A door shuts", 0.45],
  "gate-struck": ["A blow on a shut gate", 0.7],
  "gate-falls": ["A gate is broken down", 0.9],
  slam: ["A word slams down", 0.8],
  bell: ["A fighter died", 0.5],
});

const STEPS = kind("steps", {
  "step-soft": ["On earth and grass", 0.22],
  "step-stone": ["On stone", 0.2],
  "step-ice": ["On ice and snow", 0.2],
  "step-wet": ["In mud and flesh", 0.22],
});

const BLOWS = kind("blows", {
  "swing-light": ["Light swing", 0.25],
  "swing-heavy": ["Heavy swing", 0.35],
  "hit-blade": ["Blade hits", 0.7],
  "hit-heavy": ["Great blade hits", 0.8],
  "hit-blunt": ["Blunt weapon hits", 0.75],
  "hit-pan": ["Frying pan hits", 0.6],
  boing: ["Frying pan goes boing", 0.85],
  "hit-bell": ["Handbell hits", 0.6],
  "bell-rung": ["Handbell rung", 0.7],
  "hit-shot": ["Bullet hits", 0.5],
  shot: ["Gunshot", 0.9],
  "bow-shot": ["Bow lets go", 0.55],
  "crossbow-shot": ["Crossbow lets go", 0.65],
  "miss-blade": ["Blade parried", 0.3],
  "miss-blunt": ["Blunt weapon parried", 0.45],
  "miss-shot": ["Bullet misses", 0.3],
});

const VOICES = kind("voices", {
  "woman-hurt": ["Woman hurt", 0.45],
  "woman-dies": ["Woman dies", 0.5],
  "man-hurt": ["Man hurt", 0.45],
  "man-dies": ["Man dies", 0.5],
  "bones-hurt": ["Skeleton hurt", 0.5],
  "bones-die": ["Skeleton falls apart", 0.6],
  "demon-hurt": ["Demon hurt", 0.5],
  "demon-dies": ["Demon dies", 0.6],
  "hound-hurt": ["Hound hurt", 0.5],
  "hound-dies": ["Hound dies", 0.55],
});

const INTERFACE = kind("interface", {
  click: ["Click", 0.3],
  refusal: ["Not allowed", 0.35],
});

/** Every sound of Looting Hell. A new one is a line here, and its files (`tools/sounds`). */
export const SOUND_BOOK = { ...MUSIC, ...SURROUNDINGS, ...CAMP, ...BATTLE, ...STEPS, ...BLOWS, ...VOICES, ...INTERFACE };

/** What each kind of weapon sounds like: equipment says which it is. */
export const WEAPONS = {
  blade: { name: "Blade", swing: "swing-light", fires: null, hit: "hit-blade", miss: "miss-blade" },
  "great-blade": { name: "Great blade", swing: "swing-heavy", fires: null, hit: "hit-heavy", miss: "miss-blade" },
  blunt: { name: "Blunt", swing: "swing-heavy", fires: null, hit: "hit-blunt", miss: "miss-blunt" },
  pan: { name: "Frying pan", swing: "swing-heavy", fires: null, hit: "hit-pan", miss: "miss-blunt", asked: "boing" },
  bell: { name: "Bell", swing: "swing-light", fires: null, hit: "hit-bell", miss: null, asked: "bell-rung" },
  gun: { name: "Gun", swing: null, fires: "shot", hit: "hit-shot", miss: "miss-shot" },
  bow: { name: "Bow", swing: null, fires: "bow-shot", hit: "hit-shot", miss: "miss-blunt" },
  crossbow: { name: "Crossbow", swing: null, fires: "crossbow-shot", hit: "hit-shot", miss: "miss-blunt" },
  bite: { name: "Bite", swing: null, fires: null, hit: "hit-blade", miss: null },
} as const satisfies Readonly<Record<string, WeaponSounds>>;
/** What a weapon sounds like that doesn't say. */
export const USUAL_WEAPON: keyof typeof WEAPONS = "blunt";

/** Far away and seldom, so they are noticed, not listened to. */
export const CROWS: StraySound = { sound: "crow", every: { min: 22, max: 60 } };
export const WAILS: StraySound = { sound: "wail", every: { min: 16, max: 45 } };
const DRIPS: StraySound = { sound: "drip", every: { min: 2, max: 9 } };

/** What is heard on each kind of place a battlefield may be: terrains say which. */
export const PLACES = {
  hell: { name: "Hell", beds: { "ambience-hell": 1 }, strays: [WAILS] },
  cave: { name: "A cave", beds: { "ambience-cave": 1 }, strays: [DRIPS] },
  country: { name: "Open country", beds: { "ambience-wind": 1 }, strays: [CROWS] },
} as const satisfies Readonly<Record<string, Soundscape>>;
/** What is heard on a battlefield that doesn't say. */
export const USUAL_PLACE: keyof typeof PLACES = "hell";
