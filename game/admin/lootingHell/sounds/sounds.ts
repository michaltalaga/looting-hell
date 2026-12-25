import type { SoundKind } from "../../../src/domain/model/sound.ts";
import { PLACES, SOUND_BOOK, USUAL_PLACE, USUAL_WEAPON, WEAPONS } from "../../../src/themes/lootingHell/soundBook.ts";
import type { ChoiceField, Option } from "../../editor/schema.ts";
import { givenModels } from "../givenModels.ts";

const KIND_LABELS: Readonly<Record<SoundKind, string>> = {
  music: "Music",
  surroundings: "Surroundings",
  camp: "In camp",
  battle: "In battle",
  blows: "Blows",
  voices: "Voices",
  steps: "Footsteps",
  interface: "Clicks",
};

/** What sounds are for, which the menu groups them by. */
export const SOUND_KINDS = Object.entries(KIND_LABELS).map(([value, label]) => ({ value, label }));

/** Everything the game is heard by, to be listened to. */
export const SOUNDS = givenModels({ id: "sounds", label: "Sounds", itemLabel: "sound", given: Object.entries(SOUND_BOOK).map(([id, { name, kind }]) => ({ id, name, kind })) });

const named = (book: Readonly<Record<string, { readonly name: string }>>): readonly Option[] => Object.entries(book).map(([id, { name }]) => ({ id, label: name }));

/** What a weapon sounds like as it swings and lands. */
export const WEAPON_SOUND: ChoiceField = { kind: "choice", key: "sound", label: "Sounds like", options: named(WEAPONS), unset: USUAL_WEAPON, shownWhen: { key: "weapon" } };
/** What is heard on a battlefield all the time. */
export const PLACE_SOUND: ChoiceField = { kind: "choice", key: "sound", label: "Sounds like", options: named(PLACES), unset: USUAL_PLACE };
