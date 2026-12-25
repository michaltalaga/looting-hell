import { el } from "../dom/elements";
import { figureSvg } from "../games/figure";
import type { CampSetting, SceneFighter } from "./campScene";
import { pictureSlot } from "./picture";

/** How tall a painted figure stands in for a picture that can't be taken, in pixels. */
const STAND_IN_HEIGHT = 170;

/** What a line-up card tells about its fighter. */
export type LinedUp = Pick<SceneFighter, "id" | "recruitId" | "lastingInjuries" | "figure" | "recovering" | "level" | "wounds">;

/** A tall card with a fighter head to toe, their name, level and wounds underneath. It needs no camp around it: any screen may line a band up. */
export function lineUpCard({ look, pictures }: CampSetting, fighter: LinedUp, press: () => void): HTMLButtonElement {
  const { id, figure, recovering, level, wounds } = fighter;
  return el(
    "button",
    {
      className: `card line-up-card${figure.leader ? " leader" : ""}${recovering ? " recovering" : ""}`,
      attrs: { type: "button", "data-fighter": id, "data-focus": `fighter:${id}`, "aria-label": `${figure.name}, ${figure.role}` },
      onClick: press,
    },
    pictureSlot("line-up-figure", (room) => pictures.fighter(look, fighter, recovering, room), () => figureSvg(figure, STAND_IN_HEIGHT)),
    el("span", { className: "line-up-name fell" }, figure.name),
    el("span", { className: "line-up-level small" }, `${figure.role} · ${level}`),
    el("span", { className: `line-up-wounds small${wounds.length > 0 ? "" : " muted"}` }, wounds.join(", ") || "unhurt"),
  );
}
