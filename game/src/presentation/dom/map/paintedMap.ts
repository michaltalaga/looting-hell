import type { Emit } from "../../../application/view/intent";
import type { MapScreenModel } from "../../../application/view/mapScreenModel";
import { ways } from "../../ui/parts/ways";
import { actionButton } from "../../ui/pieces";
import type { MissionBoardView } from "../../board/missionBoardView";
import type { SheetDrawing } from "../board/sheetDrawing";
import { el } from "../elements";
import { elementOf, PageSurface } from "../ui/pageSurface";
import { FoldArt } from "./folded/foldArt";
import type { FoldTools, HowFolded } from "./folded/foldedMap";
import { FoldedMap } from "./folded/foldedMap";
import { Hurry } from "./hurry";
import type { Coming, MapChange, MapHand, NewOnMap } from "./mapHand";
import type { MapPicture } from "./mapPicture";
import { mapSheet } from "./mapSheet";
import type { Sight } from "./mapSights";
import { belowSight, districtSight, levelSight } from "./mapSights";
import type { MapShown, MapSpreader, Spreading, SpreadMap } from "./spreadMap";
import "./paintedMap.css";

/** So many sizes of its folds are kept. */
const SIZES_KEPT = 3;

/** A painted map of hell, open as far as the band has got: its districts light up and are gone to, what is folded up under a seal at its foot hides the rest, and beside it, on a sheet like those of the missions, stands what is known of whatever the player looks at. */
export class PaintedMap implements MapSpreader {
  private readonly picture: MapPicture;
  private readonly drawing: () => SheetDrawing;
  private readonly sheets: MissionBoardView;
  private readonly tools: FoldTools;
  private readonly hand: MapHand | null;
  /** What draws the folds, by how large and in which look. */
  private readonly arts = new Map<string, FoldArt>();
  /** Whether the player is in a hurry as a way is opened now, from one map to the next. */
  private hurry: Hurry | null = null;

  /** `drawing`: how pictures are drawn now; asked each time the map is spread out. `hand`: who puts on it what has just been opened. */
  constructor(picture: MapPicture, drawing: () => SheetDrawing, sheets: MissionBoardView, tools: FoldTools, hand: MapHand | null = null) {
    this.picture = picture;
    this.drawing = drawing;
    this.sheets = sheets;
    this.tools = tools;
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
    const sights = model.levels.flatMap((level) => [levelSight(level, this.sheets, look), ...level.districts.map((district) => districtSight(district, this.sheets, relicSlot, emit, look))]);
    const below = model.below && belowSight(model.below, this.sheets, relicSlot, emit, look);
    const all = [...sights, ...(below ? [below] : [])];
    const key = model.below?.way?.open.enabled ? model.below.way.key : null;
    // Whoever has what opens the way sees that first.
    const first = all.find(({ id }) => id === before?.lookedAt) ?? (key ? below : null) ?? all[0];
    if (first) look(first.id);
    const deepest = model.levels.at(-1)?.levelId ?? null;
    const drawing = this.drawing();
    const map = mapSheet(this.picture, drawing, { sights, below, deepest });
    const room = el("div", { className: "hell-map-room" }, map.table, told);
    room.addEventListener("click", ({ target }) => {
      if (target === room || target === map.table) emit(model.back.intent);
    });
    const element = el("div", { className: "hell-map" }, room, foot);
    const folded = new FoldedMap(
      { ...map, hears: room },
      { ...this.depths(deepest, before), isKnown: Boolean(model.below?.way), relic: key && elementOf(relicSlot("hell-map-pressed", key.lootId)), moved: before?.moved ?? 0 },
      (across) => this.artFor(across, drawing),
      drawing.grain.size,
      this.tools,
    );
    const coming = before && this.putOpened(model, before, all, { drawing, sheet: map.sheet, spread: map.spread });
    const next = key && model.below ? changeBetween(deepest, [model.below.levelId], this.picture) : null;
    if (next) this.hand?.prepare(this.picture, next);
    let gaveWay: Promise<void> | null = null;
    const shown = (): MapShown => ({ lookedAt, deepest, moved: folded.moved });
    return {
      element,
      isWhole: Promise.all([map.isPainted, folded.isThere, coming?.isHidden]).then(() => undefined),
      begin: () => {
        map.sheet.classList.remove("waits");
        void this.open(folded, coming, element);
      },
      lookAt: (id) => id !== lookedAt && all.some((sight) => sight.id === id) && look(id as string),
      shown,
      giveWay: (to, place) => {
        if (to.deepest === deepest || !key) return Promise.resolve();
        element.classList.add("gives-way");
        this.hurry ??= new Hurry(place);
        return (gaveWay ??= folded.breakSeal(place, this.hurry));
      },
    };
  }

  /** Has the fold come down that a map was let go of, and then what is new on it be drawn. */
  private async open(folded: FoldedMap, coming: Coming | null, element: HTMLElement): Promise<void> {
    const hurry = this.hurry ?? new Hurry(element);
    this.hurry = null;
    await folded.begin(hurry);
    await coming?.begin(hurry);
    hurry.isOver();
  }

  /** How many folds are undone for a band that gets no deeper than this level, and whether the last of them is only now to be. */
  private depths(deepest: string | null, before: MapShown | null): Pick<HowFolded, "at" | "from" | "begins" | "began"> {
    const ids = Object.keys(this.picture.levels);
    const [at, was] = [deepest, before?.deepest ?? null].map((id) => (id === null ? 0 : Math.max(0, ids.indexOf(id)))) as [number, number];
    const from = before && was === at - 1 ? was : at;
    const [begins, began] = [at, from].map((depth) => Object.values(this.picture.levels)[depth]?.begins ?? 0) as [number, number];
    return { at, from, begins, began };
  }

  /** The folds are made once for each size of the map: it is laid out again and again. */
  private artFor(across: number, drawing: SheetDrawing): FoldArt {
    const { size, isPixelArt } = drawing.grain;
    const key = [across, size, isPixelArt].join(" ");
    const art = this.arts.get(key) ?? new FoldArt(this.picture, across, drawing, this.tools);
    if (this.arts.size > SIZES_KEPT) this.arts.clear();
    this.arts.set(key, art);
    return art;
  }

  /** Has the levels put on the map that have been opened since it was seen last, if there are any. */
  private putOpened({ levels }: MapScreenModel, { deepest }: MapShown, sights: readonly Sight[], on: Pick<NewOnMap, "drawing" | "sheet" | "spread">): Coming | null {
    const known = levels.findIndex(({ levelId }) => levelId === deepest);
    const opened = known < 0 ? [] : levels.slice(known + 1);
    const change = changeBetween(deepest, opened.map(({ levelId }) => levelId), this.picture);
    if (!change || !this.hand) return null;
    const buttons = (ids: readonly string[]) => sights.flatMap(({ id, button }) => (ids.includes(id) ? [button] : []));
    return this.hand.put({
      ...on,
      picture: this.picture,
      change,
      names: buttons(opened.map(({ levelId }) => levelId)),
      marks: buttons(opened.flatMap(({ districts }) => districts.map(({ districtId }) => districtId))),
    });
  }
}

/** What becomes of a map that showed no deeper level than one as these are opened below that; null where that is nothing. */
function changeBetween(shown: string | null, opened: readonly string[], { levels }: MapPicture): MapChange | null {
  const [was, first, last] = [shown, opened[0], opened.at(-1)].map((id) => (id ? levels[id] : null));
  return was && first && last ? { was: was.url, is: last.url, from: first.begins, to: last.fold?.top ?? last.foot } : null;
}

function mark({ button, covering }: Sight, isLookedAt: boolean): void {
  for (const each of [button, covering]) each?.classList.toggle("selected", isLookedAt);
  button.setAttribute("aria-pressed", String(isLookedAt));
}
