import type { DistrictModel, LevelModel } from "../../../application/view/mapScreenModel";
import { client, guards, prize, tale } from "../board/missionLines";
import type { MissionBoardView } from "../board/missionBoardView";
import { coveringFor } from "../coverings";
import type { Emit } from "../elements";
import { actionButton, el } from "../elements";
import { dangerMarks } from "./dangerMarks";

/** Something on a map to be looked at. */
export interface Sight {
  readonly id: string;
  /** Its name on the map: a click there looks at it. */
  readonly button: HTMLButtonElement;
  /** What covers it on the picture and is clicked just as well: a light on what is open, darkness over what is shut; null for what has its name alone. */
  readonly covering: HTMLElement | null;
  readonly isShut: boolean;
  /** What is known of it, written on a sheet. */
  readonly told: () => HTMLElement;
  /** The way there, from what there is one to. */
  readonly way: () => HTMLElement | null;
}

type Sheets = Pick<MissionBoardView, "page">;

/** A level, by its name. */
export function levelSight({ levelId, name, about, shut }: LevelModel, sheets: Sheets, look: (id: string) => void): Sight {
  const button = el(
    "button",
    { className: `hell-map-level${shut ? " shut" : ""}`, attrs: { type: "button", "data-level": levelId, "data-focus": `level ${levelId}`, ...(shut && { "aria-label": `${name}, shut` }) }, onClick: () => look(levelId) },
    name,
  );
  return {
    id: levelId,
    button,
    covering: shut && el("div", { className: "hell-map-shut", attrs: { "aria-hidden": "true", "data-covers": `level ${levelId}` }, onClick: () => button.click() }),
    isShut: shut !== null,
    told: () => sheets.page(name, tale(about), ...(shut ? [el("p", { className: "hell-map-barrier" }, shut.barrier), el("p", {}, shut.key), el("p", { className: "quest-intel" }, shut.where)] : [])),
    way: () => null,
  };
}

/** A district, by its name and how dangerous it is there now. */
export function districtSight({ districtId, name, about, raid, danger }: DistrictModel, sheets: Sheets, emit: Emit, look: (id: string) => void): Sight {
  const button = el(
    "button",
    { className: "hell-map-district", attrs: { type: "button", "data-district": districtId, "data-focus": `district ${districtId}` }, onClick: () => look(districtId) },
    el("span", { className: "hell-map-name" }, name),
    dangerMarks(danger),
  );
  const { action } = raid;
  return {
    id: districtId,
    button,
    covering: coveringFor(button, `district ${districtId}`),
    isShut: false,
    told: () =>
      sheets.page(
        name,
        tale(about),
        el("h3", { className: "hell-map-raid" }, raid.name),
        el("p", {}, raid.description),
        client(raid),
        guards(raid),
        el("p", { className: "hell-map-danger" }, "Danger", dangerMarks(danger, true)),
        prize(raid),
        !action.enabled && action.reason ? el("p", { className: "quest-refusal" }, action.reason) : null,
      ),
    way: () => actionButton(action, emit, "onward"),
  };
}
