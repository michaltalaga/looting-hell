import type { DistrictModel, KeyModel, LevelModel, ShutModel } from "../../../application/view/mapScreenModel";
import { client, guards, prize, tale } from "../board/missionLines";
import type { MissionBoardView } from "../board/missionBoardView";
import { coveringFor, pointTogether } from "../coverings";
import type { Emit } from "../elements";
import { actionButton, el } from "../elements";
import { dangerMarks } from "./dangerMarks";
import type { RelicSlot } from "./hellMapView";

/** Something on a map to be looked at. */
export interface Sight {
  readonly id: string;
  /** Its name on the map: a click there looks at it. */
  readonly button: HTMLButtonElement;
  /** What covers it on the picture and is clicked just as well: a light on what is open, darkness over what is shut; null for what has its name alone. */
  readonly covering: HTMLElement | null;
  readonly isShut: boolean;
  /** The slip of parchment on what is shut that shows what opens it, clicked as well as its name; null on what is open. */
  readonly key: HTMLElement | null;
  /** What is known of it, written on a sheet. */
  readonly told: () => HTMLElement;
  /** The way there, from what there is one to. */
  readonly way: () => HTMLElement | null;
}

type Sheets = Pick<MissionBoardView, "page">;

/** A level, by its name. */
export function levelSight({ levelId, name, about, shut }: LevelModel, sheets: Sheets, relicSlot: RelicSlot, look: (id: string) => void): Sight {
  const button = el(
    "button",
    { className: `hell-map-level${shut ? " shut" : ""}`, attrs: { type: "button", "data-level": levelId, "data-focus": `level ${levelId}`, ...(shut && { "aria-label": `${name}, shut. ${needed(shut.key)} ${shut.key.name}` }) }, onClick: () => look(levelId) },
    name,
  );
  const open = { id: levelId, button, covering: null, isShut: false, key: null, told: () => sheets.page(name, tale(about)), way: () => null };
  if (!shut) return open;
  const over = (className: string, attrs: Readonly<Record<string, string>>, ...inside: readonly HTMLElement[]) => el("div", { className, attrs: { "aria-hidden": "true", ...attrs }, onClick: () => button.click() }, ...inside);
  const covering = over("hell-map-shut", { "data-covers": `level ${levelId}` });
  const key = over("hell-map-key", { "data-key": levelId }, relicSlot("hell-map-relic", shut.key.lootId), keyWords(shut.key));
  pointTogether([button, covering, key]);
  return { ...open, covering, isShut: true, key, told: () => sheets.page(name, tale(about), ...shutLines(shut, relicSlot)) };
}

/** What is told of the way to a level that is shut: what bars it, the relic that would open it, why, and where that is. */
function shutLines({ barrier, key, why, where }: ShutModel, relicSlot: RelicSlot): readonly HTMLElement[] {
  return [
    el("p", { className: "hell-map-barrier" }, barrier),
    el("div", { className: "hell-map-needed" }, relicSlot("hell-map-relic", key.lootId), keyWords(key)),
    el("p", {}, why),
    el("p", { className: "quest-intel" }, where),
  ];
}

/** Which relic it takes, and whether the band has it. */
const keyWords = (key: KeyModel): HTMLElement => el("p", { className: "hell-map-key-words" }, el("span", { className: "hell-map-key-state" }, needed(key)), key.name);
const needed = ({ isKept }: KeyModel): string => (isKept ? "You have the" : "Needs the");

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
    key: null,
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
