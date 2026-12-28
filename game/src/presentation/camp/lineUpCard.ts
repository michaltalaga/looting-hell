import type { Child } from "../dom/elements";
import { el } from "../dom/elements";
import { figureSvg } from "../games/figure";
import type { CampSetting, SceneFighter } from "./campScene";
import { pictureSlot } from "./picture";

/** How tall a painted figure stands in for a picture that can't be taken, in pixels. */
const STAND_IN_HEIGHT = 170;

/** Whoever is pictured head to toe on a card. */
export type Pictured = Pick<SceneFighter, "recruitId" | "lastingInjuries" | "figure" | "recovering">;

/** What a line-up card tells about its fighter. */
export type LinedUp = Pictured & Pick<SceneFighter, "id" | "level" | "wounds">;

/** A tall card with a fighter head to toe, their name, level and wounds underneath. It needs no camp around it: any screen may line a band up. */
export function lineUpCard(setting: CampSetting, fighter: LinedUp, press: () => void): HTMLButtonElement {
  const { id, figure, recovering, level, wounds } = fighter;
  return picturedCard(
    setting,
    fighter,
    {
      className: `card line-up-card${figure.leader ? " leader" : ""}${recovering ? " recovering" : ""}`,
      attrs: { "data-fighter": id, "data-focus": `fighter:${id}`, "aria-label": `${figure.name}, ${figure.role}` },
      onClick: press,
    },
    el("span", { className: "line-up-level small" }, `${figure.role} · ${level}`),
    el("span", { className: `line-up-wounds small${wounds.length > 0 ? "" : " muted"}` }, wounds.join(", ") || "unhurt"),
  );
}

/** What a card is made with: its classes and attributes, what it says to whoever points at it, and what a click on it does. */
interface CardOptions {
  readonly className: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly tip?: string;
  readonly onClick: () => void;
}

/** Somebody head to toe, to be clicked, with their name underneath and then whatever else is told of them. */
export function picturedCard({ look, pictures }: CampSetting, person: Pictured, { attrs, ...options }: CardOptions, ...told: readonly Child[]): HTMLButtonElement {
  const { figure, recovering } = person;
  return el(
    "button",
    { ...options, attrs: { type: "button", ...attrs } },
    pictureSlot("line-up-figure", (room) => pictures.fighter(look, person, recovering, room), () => figureSvg(figure, STAND_IN_HEIGHT)),
    el("span", { className: "line-up-name heading" }, figure.name),
    ...told,
  );
}
