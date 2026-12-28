import type { About, Child, PieceOf } from "../ui/piece";
import { doll, line, pressable } from "../ui/pieces";
import type { CampSetting, SceneFighter } from "./campScene";
import { pictureOfPerson } from "./pictured";

/** How tall a painted figure stands in for a picture that can't be taken, in pixels. */
const STAND_IN_HEIGHT = 170;

/** Whoever is pictured head to toe on a card. */
export type Pictured = Pick<SceneFighter, "recruitId" | "lastingInjuries" | "figure" | "recovering">;

/** What a line-up card tells about its fighter. */
export type LinedUp = Pictured & Pick<SceneFighter, "id" | "level" | "wounds">;

/** What a click on a card does, whether it can be clicked, and whether whoever is on it is chosen. */
interface Pressed {
  readonly press: () => void;
  readonly enabled?: boolean;
  readonly isOn?: boolean;
}

/** A tall card with a fighter head to toe, their name, level and wounds underneath, then whatever else is `told` of them. It needs no camp around it: any screen may line a band up. `as` are names it goes by besides. */
export function lineUpCard(setting: CampSetting, fighter: LinedUp, pressed: Pressed, as = "", ...told: readonly Child[]): PieceOf<"button"> {
  const { id, figure, recovering, level, wounds } = fighter;
  return picturedCard(
    setting,
    fighter,
    { name: `card line-up-card${figure.leader ? " leader" : ""}${recovering ? " recovering" : ""} ${as}`, key: `fighter:${id}`, label: `${figure.name}, ${figure.role}`, marks: { fighter: id }, ...pressed },
    line({ name: "line-up-level small" }, `${figure.role} · ${level}`),
    line({ name: `line-up-wounds small${wounds.length > 0 ? "" : " muted"}` }, wounds.join(", ") || "unhurt"),
    ...told,
  );
}

/** Somebody head to toe, to be clicked, with their name underneath and then whatever else is told of them. */
export const picturedCard = (setting: CampSetting, person: Pictured, about: About & Pressed, ...told: readonly Child[]): PieceOf<"button"> => pressable(about, pictureOfPerson(setting, person, person.recovering, { name: "line-up-figure", standIn: doll(person.figure, STAND_IN_HEIGHT) }), line({ name: "line-up-name heading" }, person.figure.name), ...told);
