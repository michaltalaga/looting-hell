import type { PieceOf } from "../../ui/piece";
import { group, pressable } from "../../ui/pieces";

/** A mood the battlefield can be shown in. */
export interface MoodChoice<Id extends string = string> {
  readonly id: Id;
  readonly name: string;
}

/** The moods side by side, the one shown now marked; another is chosen without leaving the battle. */
export const moodPicker = <Id extends string>(moods: readonly MoodChoice<Id>[], shown: Id, choose: (id: Id) => void): PieceOf<"part"> => group({ name: "moods", label: "Mood of the battlefield" }, ...moods.map(({ id, name }) => pressable({ name: "mood", key: id, isOn: id === shown, press: () => id !== shown && choose(id) }, name)));
