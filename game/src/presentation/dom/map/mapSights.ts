import type { Emit } from "../../../application/view/intent";
import type { BelowModel, DistrictModel, KeyModel, LevelModel, WayDownModel } from "../../../application/view/mapScreenModel";
import type { MissionBoardView } from "../../board/missionBoardView";
import { client, guards, prize, tale } from "../../board/missionLines";
import { dangerMarks } from "../../map/dangerMarks";
import type { RelicSlot } from "../../map/hellMapView";
import type { Child, Piece, PieceOf } from "../../ui/piece";
import { tipSheet } from "../../ui/parts/tipSheet";
import { actionButton, box, heading, line, paragraph } from "../../ui/pieces";
import { coveringFor } from "../coverings";
import { el } from "../elements";
import { elementOf } from "../ui/pageSurface";
import { placeMark } from "./placeMark";

/** Something on a map to be looked at. */
export interface Sight {
  readonly id: string;
  /** What is clicked to look at it: its name on the map, its mark there, or the seal that hides it. */
  readonly button: HTMLButtonElement;
  /** What lights it up on the picture, and is clicked just as well; null for what has its button alone. */
  readonly covering: HTMLElement | null;
  /** What is known of it, written on a sheet. */
  readonly told: () => Piece;
  /** The way there, from what there is one to. */
  readonly way: () => PieceOf<"button"> | null;
}

type Sheets = Pick<MissionBoardView, "page">;

/** A level, by its name. */
export function levelSight({ levelId, name, about }: LevelModel, sheets: Sheets, look: (id: string) => void): Sight {
  const button = el("button", { className: "hell-map-level", attrs: { type: "button", "data-level": levelId, "data-focus": `level ${levelId}` }, onClick: () => look(levelId) }, name);
  return { id: levelId, button, covering: null, told: () => sheets.page(name, tale(about)), way: () => null };
}

/** What lies below the deepest level that the band gets into: it is folded up under a seal, which shows by its stamp what breaks it once the band has found the way. A click on that opens it, if the band has the relic. */
export function belowSight({ levelId, way, unknown }: BelowModel, sheets: Sheets, relicSlot: RelicSlot, emit: Emit, look: (id: string) => void): Sight {
  const open = () => {
    look(levelId);
    if (way?.open.enabled) emit(way.open.intent);
  };
  const name = way ? `${way.heading}. ${needed(way.key)} ${way.key.name}` : unknown.heading;
  // As the level is to be looked at once it is open, it has the same place for the keyboard.
  const button = el("button", { className: `hell-map-below${way?.open.enabled ? " fits" : ""}`, attrs: { type: "button", "data-below": levelId, "data-focus": `level ${levelId}`, "aria-label": name }, tip: name, onClick: open });
  return {
    id: levelId,
    button,
    covering: null,
    told: () => (way ? sheets.page(way.heading, ...wayLines(way, relicSlot)) : sheets.page(unknown.heading, tale(unknown.about))),
    way: () => (way?.open.enabled ? actionButton(way.open, emit, "onward") : null),
  };
}

/** What is told of the way further down: what bars it, the relic that opens it, why, and where that is. */
const wayLines = ({ barrier, key, why, where }: WayDownModel, relicSlot: RelicSlot): readonly Child[] => [
  paragraph({ name: "hell-map-barrier" }, barrier),
  box({ name: "hell-map-needed" }, relicSlot("hell-map-relic", key.lootId), keyWords(key)),
  paragraph({}, why),
  where && paragraph({ name: "quest-intel" }, where),
];

/** Which relic it takes, and whether the band has it. */
const keyWords = (key: KeyModel): PieceOf<"part"> => line({ name: "hell-map-key-words" }, line({ name: "hell-map-key-state" }, needed(key)), key.name);
const needed = ({ isKept }: KeyModel): string => (isKept ? "You have the" : "Needs the");

/** A district, by a mark on the map as towns have; whoever points at it, or at the thing itself, sees its name there and how dangerous it is now. What the camp waits for is drawn beside the mark of where it is to be had. */
export function districtSight({ districtId, name, about, raid, sought, danger }: DistrictModel, sheets: Sheets, relicSlot: RelicSlot, emit: Emit, look: (id: string) => void): Sight {
  const button = el(
    "button",
    { className: "hell-map-place-mark", attrs: { type: "button", "data-district": districtId, "data-focus": `district ${districtId}`, "aria-label": [name, danger.label, ...(sought ? [`${sought.name} for the camp`] : [])].join(". ") }, onClick: () => look(districtId) },
    ...placeMark(),
    sought && elementOf(relicSlot("hell-map-sought", sought.lootId)),
    elementOf(tipSheet({ name: "hell-map-tip" }, name, dangerMarks(danger), sought && line({ name: "hell-map-tip-sought" }, sought.name))),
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
        heading({ name: "hell-map-raid" }, raid.name),
        paragraph({}, raid.description),
        sought ? box({ name: "hell-map-needed" }, relicSlot("hell-map-relic", sought.lootId), client(raid)) : client(raid),
        guards(raid),
        paragraph({ name: "hell-map-danger" }, "Danger", dangerMarks(danger, true)),
        prize(raid),
        !action.enabled && action.reason && paragraph({ name: "quest-refusal" }, action.reason),
      ),
    way: () => actionButton(action, emit, "onward"),
  };
}
