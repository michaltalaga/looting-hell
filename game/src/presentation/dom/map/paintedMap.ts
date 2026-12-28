import type { MapScreenModel } from "../../../application/view/mapScreenModel";
import type { MissionBoardView } from "../board/missionBoardView";
import type { SheetDrawing } from "../board/sheetDrawing";
import type { Emit } from "../elements";
import { actionButton, el } from "../elements";
import { ways } from "../ways";
import type { HellMapView, SpreadMap, Spreading } from "./hellMapView";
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

  /** `drawing`: how pictures are drawn now; asked each time the map is spread out. */
  constructor(picture: MapPicture, drawing: () => SheetDrawing, sheets: MissionBoardView) {
    this.picture = picture;
    this.drawing = drawing;
    this.sheets = sheets;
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
    const room = el("div", { className: "hell-map-room" }, mapSheet(this.picture, this.drawing(), { sights, below, deepest, before }), told);
    room.addEventListener("click", ({ target }) => {
      if (target === room) emit(model.back.intent);
    });
    // As in any dialog, keys are not the camera's of the camp behind it.
    const element = el("div", { className: "hell-map", attrs: { role: "dialog", "data-testid": "map-screen", "aria-label": model.heading, tabindex: "-1" } }, room, foot);
    return { element, shown: () => ({ lookedAt, deepest }) };
  }
}

function mark({ button, covering }: Sight, isLookedAt: boolean): void {
  for (const each of [button, covering]) each?.classList.toggle("selected", isLookedAt);
  button.setAttribute("aria-pressed", String(isLookedAt));
}
