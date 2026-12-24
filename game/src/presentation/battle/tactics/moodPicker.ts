import { el } from "../../dom/elements";

/** A mood the battlefield can be shown in. */
export interface MoodChoice<Id extends string = string> {
  readonly id: Id;
  readonly name: string;
}

/** The moods side by side, the one shown now marked; another is chosen without leaving the battle. */
export function moodPicker<Id extends string>(moods: readonly MoodChoice<Id>[], shown: Id, choose: (id: Id) => void): HTMLElement {
  return el(
    "div",
    { className: "moods", attrs: { role: "group", "aria-label": "Mood of the battlefield" } },
    ...moods.map(({ id, name }) => el("button", { className: "mood", attrs: { type: "button", "aria-pressed": String(id === shown) }, onClick: () => id !== shown && choose(id) }, name)),
  );
}
