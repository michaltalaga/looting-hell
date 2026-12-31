import type { SoundDefinition, SoundTheme, VoiceSounds } from "../../domain/model/sound";
import { isCreature } from "./creatures";
import { FIGURE_BUILDS } from "./figures";
import { CROWS, PLACES, SOUND_BOOK, USUAL_PLACE, USUAL_WEAPON, WAILS, WEAPONS } from "./soundBook";

/** The files, made by `tools/sounds` out of the recordings in `pipeline/sources/sounds/`: a sound's name, numbered where it has several takes. */
const FILES: Readonly<Record<string, string>> = import.meta.glob<string>("./sounds/*.ogg", { eager: true, query: "?url&no-inline", import: "default" });
const TAKE = /^.*\/(.+?)(?:-\d+)?\.ogg$/;

type SoundIn<Book> = Readonly<Record<keyof Book, SoundDefinition>>;
const takesOf = (id: string): readonly string[] => Object.entries(FILES).filter(([path]) => TAKE.exec(path)?.[1] === id).map(([, url]) => url);
const SOUNDS = Object.fromEntries(Object.entries(SOUND_BOOK).map(([id, entry]) => [id, { ...entry, takes: takesOf(id) }])) as SoundIn<typeof SOUND_BOOK>;

const MAN: VoiceSounds = { hurt: "man-hurt", dies: "man-dies" };
/** The voice of each kind of body: the wardrobe's, hell's creatures, and the trial battle's whole figures. */
const BODY_VOICES: Readonly<Record<string, VoiceSounds>> = {
  man: MAN,
  woman: { hurt: "woman-hurt", dies: "woman-dies" },
  "peasant-woman": { hurt: "woman-hurt", dies: "woman-dies" },
  skeleton: { hurt: "bones-hurt", dies: "bones-die" },
  flayer: { hurt: "demon-hurt", dies: "demon-dies" },
  doorkeeper: { hurt: "demon-hurt", dies: "demon-dies" },
  worm: { hurt: "demon-hurt", dies: "demon-dies" },
  hellhound: { hurt: "hound-hurt", dies: "hound-dies" },
  dog: { hurt: "hound-hurt", dies: "hound-dies" },
  cur: { hurt: "hound-hurt", dies: "hound-dies" },
};

/** Everything Looting Hell is heard by. */
export const LOOTING_HELL_SOUNDS: SoundTheme = {
  sounds: SOUNDS,
  music: {
    // Pieces unlike one another stand side by side, as they are played in this order.
    camp: [
      "music-camp-silence",
      "music-camp-organ",
      "music-camp-shadows",
      "music-camp-prelude",
      "music-camp-chant",
      "music-camp-aftermath",
      "music-camp-confined",
      "music-camp-castle",
      "music-camp-gongs",
    ],
    battle: [
      "music-battle-apocalypse",
      "music-battle-hunted",
      "music-battle-streets",
      "music-battle-catacombs",
      "music-battle-temple",
      "music-battle-trepidation",
      "music-battle-ancient-evil",
      "music-battle-wasteland",
      "music-battle-confrontation",
    ],
  },
  openings: [
    { battle: "opening-bell", fight: "fight-bell" },
    { battle: "opening-damned", fight: "fight-damned" },
    { battle: "opening-blow", fight: "fight-blow" },
  ],
  weapons: WEAPONS,
  usualWeapon: USUAL_WEAPON,
  voiceOf(figureId) {
    if (figureId === null) return MAN;
    return BODY_VOICES[isCreature(figureId) ? figureId : (FIGURE_BUILDS.get(figureId) ?? figureId)] ?? MAN;
  },
  steps: {
    grass: "step-soft",
    earth: "step-soft",
    ash: "step-soft",
    sand: "step-soft",
    blight: "step-soft",
    rock: "step-stone",
    brimstone: "step-stone",
    flagstone: "step-stone",
    ice: "step-ice",
    mire: "step-wet",
    marsh: "step-wet",
    flesh: "step-wet",
  },
  places: PLACES,
  usualPlace: USUAL_PLACE,
  // The road to Hell's gate crosses a stream.
  camp: { name: "The camp", beds: { "ambience-wind": 0.8, "ambience-hell": 0.3, "ambience-stream": 0.35 }, strays: [CROWS, { ...WAILS, every: { min: 50, max: 120 } }] },
  buildingSite: [{ sound: "hammering", every: { min: 6, max: 18 } }, { sound: "sawing", every: { min: 14, max: 40 } }],
  wrongPatient: [{ sound: "snoring", every: { min: 12, max: 32 } }],
  scenery: { running: "ambience-stream", boiling: "ambience-boiling", burning: "ambience-fire" },
};
