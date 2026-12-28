import type { BelowModel, DistrictModel, KeyModel, LevelModel, WayDownModel } from "../../../application/view/mapScreenModel";
import { client, guards, prize, tale } from "../board/missionLines";
import type { MissionBoardView } from "../board/missionBoardView";
import { coveringFor } from "../coverings";
import type { Emit } from "../elements";
import { actionButton, el } from "../elements";
import { tipSheet } from "../tooltip/tipSheet";
import { dangerMarks } from "./dangerMarks";
import type { RelicSlot } from "./hellMapView";
import { placeMark } from "./placeMark";

/** Something on a map to be looked at. */
export interface Sight {
  readonly id: string;
  /** What is clicked to look at it: its name on the map, its mark there, or the roll that hides it. */
  readonly button: HTMLButtonElement;
  /** What lights it up on the picture, and is clicked just as well; null for what has its button alone. */
  readonly covering: HTMLElement | null;
  /** What is known of it, written on a sheet. */
  readonly told: () => HTMLElement;
  /** The way there, from what there is one to. */
  readonly way: () => HTMLElement | null;
}

type Sheets = Pick<MissionBoardView, "page">;

/** A level, by its name. */
export function levelSight({ levelId, name, about }: LevelModel, sheets: Sheets, look: (id: string) => void): Sight {
  const button = el("button", { className: "hell-map-level", attrs: { type: "button", "data-level": levelId, "data-focus": `level ${levelId}` }, onClick: () => look(levelId) }, name);
  return { id: levelId, button, covering: null, told: () => sheets.page(name, tale(about)), way: () => null };
}

/** What lies below the deepest level that the band gets into: the roll of what is still hidden, with a slip on it that shows the relic it takes once the band has found the way. A click on that opens it, if the band has the relic. */
export function belowSight({ levelId, way, unknown }: BelowModel, sheets: Sheets, relicSlot: RelicSlot, emit: Emit, look: (id: string) => void): Sight {
  const open = () => {
    look(levelId);
    if (way?.open.enabled) emit(way.open.intent);
  };
  const slip = way && el("span", { className: `hell-map-key${way.open.enabled ? " fits" : ""}` }, relicSlot("hell-map-relic", way.key.lootId), keyWords(way.key));
  const name = way ? `${way.heading}. ${needed(way.key)} ${way.key.name}` : unknown.heading;
  // As the level is to be looked at once it is open, it has the same place for the keyboard.
  const button = el("button", { className: "hell-map-roll", attrs: { type: "button", "data-below": levelId, "data-focus": `level ${levelId}`, "aria-label": name }, onClick: open }, slip);
  return {
    id: levelId,
    button,
    covering: null,
    told: () => (way ? sheets.page(way.heading, ...wayLines(way, relicSlot)) : sheets.page(unknown.heading, tale(unknown.about))),
    way: () => (way?.open.enabled ? actionButton(way.open, emit, "onward") : null),
  };
}

/** What is told of the way further down: what bars it, the relic that opens it, why, and where that is. */
function wayLines({ barrier, key, why, where }: WayDownModel, relicSlot: RelicSlot): readonly (HTMLElement | null)[] {
  return [
    el("p", { className: "hell-map-barrier" }, barrier),
    el("div", { className: "hell-map-needed" }, relicSlot("hell-map-relic", key.lootId), keyWords(key)),
    el("p", {}, why),
    where === null ? null : el("p", { className: "quest-intel" }, where),
  ];
}

/** Which relic it takes, and whether the band has it. */
const keyWords = (key: KeyModel): HTMLElement => el("span", { className: "hell-map-key-words" }, el("span", { className: "hell-map-key-state" }, needed(key)), key.name);
const needed = ({ isKept }: KeyModel): string => (isKept ? "You have the" : "Needs the");

/** A district, by a mark on the map as towns have; whoever points at it, or at the thing itself, sees its name there and how dangerous it is now. */
export function districtSight({ districtId, name, about, raid, danger }: DistrictModel, sheets: Sheets, emit: Emit, look: (id: string) => void): Sight {
  const button = el(
    "button",
    { className: "hell-map-place-mark", attrs: { type: "button", "data-district": districtId, "data-focus": `district ${districtId}`, "aria-label": `${name}. ${danger.label}` }, onClick: () => look(districtId) },
    ...placeMark(),
    tipSheet("hell-map-tip", name, dangerMarks(danger)),
  );
  const { action } = raid;
  return {
    id: districtId,
    button,
    covering: coveringFor(button, `district ${districtId}`),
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
