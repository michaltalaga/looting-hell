import type { MapScreenModel } from "../../../application/view/mapScreenModel";
import type { MissionBoardView } from "../board/missionBoardView";
import type { SheetDrawing } from "../board/sheetDrawing";
import type { Emit } from "../elements";
import { actionButton, el } from "../elements";
import { ways } from "../ways";
import type { HellMapView, MapShown, SpreadMap, Spreading } from "./hellMapView";
import type { MapBand, MapHand, NewOnMap } from "./mapHand";
import type { MapPicture } from "./mapPicture";
import { mapSheet, unrolledTo } from "./mapSheet";
import type { Sight } from "./mapSights";
import { belowSight, districtSight, levelSight } from "./mapSights";
import "./paintedMap.css";

/** A painted map of hell, unrolled as far as the band has got: its districts light up and are gone to, the roll at its foot hides the rest, and beside it, on a sheet like those of the missions, stands what is known of whatever the player looks at. */
export class PaintedMap implements HellMapView {
  private readonly picture: MapPicture;
  private readonly drawing: () => SheetDrawing;
  private readonly sheets: MissionBoardView;
  private readonly hand: MapHand | null;

  /** `drawing`: how pictures are drawn now; asked each time the map is spread out. `hand`: who puts on it what has just been opened. */
  constructor(picture: MapPicture, drawing: () => SheetDrawing, sheets: MissionBoardView, hand: MapHand | null = null) {
    this.picture = picture;
    this.drawing = drawing;
    this.sheets = sheets;
    this.hand = hand;
  }

  spread(model: MapScreenModel, emit: Emit, { before, relicSlot }: Spreading): SpreadMap {
    const told = el("div", { className: "hell-map-told", attrs: { "aria-live": "polite" } });
    const foot = ways({ left: [actionButton(model.back, emit, "other")], right: [] });
    const wayOn = foot.querySelector(".ways-right") as HTMLElement;
    let lookedAt: string | null = null;
    const look = (id: string) => {
      lookedAt = id;
      for (const sight of all) mark(sight, sight.id === id);
      const sight = all.find((each) => each.id === id);
      const way = sight?.way();
      told.replaceChildren(...(sight ? [sight.told()] : []));
      wayOn.replaceChildren(...(way ? [way] : []));
    };
    const sights = model.levels.flatMap((level) => [levelSight(level, this.sheets, look), ...level.districts.map((district) => districtSight(district, this.sheets, emit, look))]);
    const below = model.below && belowSight(model.below, this.sheets, relicSlot, emit, look);
    const all = [...sights, ...(below ? [below] : [])];
    // Whoever has what opens the way sees that first.
    const first = all.find(({ id }) => id === before?.lookedAt) ?? (model.below?.way?.open.enabled ? below : null) ?? all[0];
    if (first) look(first.id);
    const deepest = model.levels.at(-1)?.levelId ?? null;
    const drawing = this.drawing();
    const { sheet, spread } = mapSheet(this.picture, drawing, { sights, below, deepest, before });
    const room = el("div", { className: "hell-map-room" }, sheet, told);
    room.addEventListener("click", ({ target }) => {
      if (target === room) emit(model.back.intent);
    });
    // As in any dialog, keys are not the camera's of the camp behind it.
    const element = el("div", { className: "hell-map", attrs: { role: "dialog", "data-testid": "map-screen", "aria-label": model.heading, tabindex: "-1" } }, room, foot);
    if (before) this.putOpened(model, before, all, { drawing, screen: element, sheet, spread });
    if (model.below?.way?.open.enabled) this.hand?.prepare(this.picture, bandBetween(deepest, model.below.levelId, this.picture));
    return { element, shown: () => ({ lookedAt, deepest }) };
  }

  /** Has the levels put on the map that have been opened since it was seen last. */
  private putOpened({ levels }: MapScreenModel, { deepest }: MapShown, sights: readonly Sight[], on: Pick<NewOnMap, "drawing" | "screen" | "sheet" | "spread">): void {
    const known = levels.findIndex(({ levelId }) => levelId === deepest);
    const opened = known < 0 ? [] : levels.slice(known + 1);
    const last = opened.at(-1);
    if (!last) return;
    const buttons = (ids: readonly string[]) => sights.flatMap(({ id, button }) => (ids.includes(id) ? [button] : []));
    this.hand?.put({
      ...on,
      picture: this.picture,
      band: bandBetween(deepest, last.levelId, this.picture),
      names: buttons(opened.map(({ levelId }) => levelId)),
      strips: buttons(opened.flatMap(({ districts }) => districts.map(({ districtId }) => districtId))),
    });
  }
}

/** What is unrolled as a map that showed one level at the most gets to another. */
function bandBetween(shown: string | null, next: string, picture: MapPicture): MapBand {
  return { from: unrolledTo(shown, picture).foot, to: unrolledTo(next, picture).foot };
}

function mark({ button, covering }: Sight, isLookedAt: boolean): void {
  for (const each of [button, covering]) each?.classList.toggle("selected", isLookedAt);
  button.setAttribute("aria-pressed", String(isLookedAt));
}
