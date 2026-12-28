import type { Emit } from "../../../application/view/intent";
import type { MapScreenModel } from "../../../application/view/mapScreenModel";
import { ways } from "../../ui/parts/ways";
import { actionButton, drawing as drawn } from "../../ui/pieces";
import type { MissionBoardView } from "../../board/missionBoardView";
import type { SheetDrawing } from "../board/sheetDrawing";
import { el } from "../elements";
import { OnPage } from "../ui/kinds/drawing";
import { PageSurface } from "../ui/pageSurface";
import type { HellMapView, MapShown, Spreading, SpreadMap } from "../../map/hellMapView";
import type { MapChange, MapHand, NewOnMap } from "./mapHand";
import type { MapPicture } from "./mapPicture";
import { mapSheet } from "./mapSheet";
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
    const foot = el("div");
    const [sheet, corners] = [new PageSurface(told), new PageSurface(foot)];
    let lookedAt: string | null = null;
    const look = (id: string) => {
      lookedAt = id;
      for (const sight of all) mark(sight, sight.id === id);
      const sight = all.find((each) => each.id === id);
      sheet.show(sight?.told());
      corners.show(ways({ left: [actionButton(model.back, emit, "other")], right: [sight?.way()] }));
    };
    const sights = model.levels.flatMap((level) => [levelSight(level, this.sheets, look), ...level.districts.map((district) => districtSight(district, this.sheets, emit, look))]);
    const below = model.below && belowSight(model.below, this.sheets, relicSlot, emit, look);
    const all = [...sights, ...(below ? [below] : [])];
    // Whoever has what opens the way sees that first.
    const first = all.find(({ id }) => id === before?.lookedAt) ?? (model.below?.way?.open.enabled ? below : null) ?? all[0];
    if (first) look(first.id);
    const deepest = model.levels.at(-1)?.levelId ?? null;
    const drawing = this.drawing();
    const { sheet: map, spread } = mapSheet(this.picture, drawing, { sights, below, deepest, before });
    const room = el("div", { className: "hell-map-room" }, map, told);
    room.addEventListener("click", ({ target }) => {
      if (target === room) emit(model.back.intent);
    });
    // As in any dialog, keys are not the camera's of the camp behind it.
    const element = el("div", { className: `hell-map${before ? "" : " arriving"}`, attrs: { role: "dialog", "data-testid": "map-screen", "aria-label": model.heading, tabindex: "-1" } }, room, foot);
    if (before) this.putOpened(model, before, all, { drawing, screen: element, sheet: map, spread });
    const next = model.below?.way?.open.enabled ? changeBetween(deepest, [model.below.levelId], this.picture) : null;
    if (next) this.hand?.prepare(this.picture, next);
    return {
      piece: drawn(new OnPage(element), "map"),
      shown: () => ({ lookedAt, deepest }),
      get hasKeys() {
        return element.contains(element.ownerDocument.activeElement);
      },
      takeKeys: () => element.focus({ preventScroll: true }),
    };
  }

  /** Has the levels put on the map that have been opened since it was seen last. */
  private putOpened({ levels }: MapScreenModel, { deepest }: MapShown, sights: readonly Sight[], on: Pick<NewOnMap, "drawing" | "screen" | "sheet" | "spread">): void {
    const known = levels.findIndex(({ levelId }) => levelId === deepest);
    const opened = known < 0 ? [] : levels.slice(known + 1);
    const change = changeBetween(deepest, opened.map(({ levelId }) => levelId), this.picture);
    if (!change) return;
    const buttons = (ids: readonly string[]) => sights.flatMap(({ id, button }) => (ids.includes(id) ? [button] : []));
    this.hand?.put({
      ...on,
      picture: this.picture,
      change,
      names: buttons(opened.map(({ levelId }) => levelId)),
      strips: buttons(opened.flatMap(({ districts }) => districts.map(({ districtId }) => districtId))),
    });
  }
}

/** What becomes of a map that showed no deeper level than one as these are opened below that; null where that is nothing. */
function changeBetween(shown: string | null, opened: readonly string[], { levels }: MapPicture): MapChange | null {
  const [was, first, last] = [shown, opened[0], opened.at(-1)].map((id) => (id ? levels[id] : null));
  return was && first && last ? { was: was.url, is: last.url, from: first.begins, to: last.foot } : null;
}

function mark({ button, covering }: Sight, isLookedAt: boolean): void {
  for (const each of [button, covering]) each?.classList.toggle("selected", isLookedAt);
  button.setAttribute("aria-pressed", String(isLookedAt));
}
