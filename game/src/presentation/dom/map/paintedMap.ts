import type { MapScreenModel } from "../../../application/view/mapScreenModel";
import type { MissionBoardView } from "../board/missionBoardView";
import type { SheetDrawing } from "../board/sheetDrawing";
import type { Spot } from "../coverings";
import { coverSpots } from "../coverings";
import type { Emit } from "../elements";
import { actionButton, el } from "../elements";
import { ways } from "../ways";
import type { HellMapView, SpreadMap, Spreading } from "./hellMapView";
import type { LevelPlace, MapPicture } from "./mapPicture";
import type { Sight } from "./mapSights";
import { districtSight, levelSight } from "./mapSights";
import "./paintedMap.css";

/** A painted map of hell: its districts light up and are gone to, what is shut lies in the dark under a slip that shows the relic it takes, and beside it, on a sheet like those of the missions, stands what is known of whatever the player looks at. */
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

  spread(model: MapScreenModel, emit: Emit, { lookedAt, relicSlot }: Spreading): SpreadMap {
    const told = el("div", { className: "hell-map-told", attrs: { "aria-live": "polite" } });
    const foot = ways({ left: [actionButton(model.back, emit, "other")], right: [] });
    const wayOn = foot.querySelector(".ways-right") as HTMLElement;
    let looked: string | null = null;
    const look = (id: string) => {
      looked = id;
      for (const sight of sights) mark(sight, sight.id === id);
      const sight = sights.find((each) => each.id === id);
      const way = sight?.way();
      told.replaceChildren(...(sight ? [sight.told()] : []));
      wayOn.replaceChildren(...(way ? [way] : []));
    };
    const sights = model.levels.flatMap((level) => [levelSight(level, this.sheets, relicSlot, look), ...level.districts.map((district) => districtSight(district, this.sheets, emit, look))]);
    const first = sights.find(({ id }) => id === lookedAt) ?? sights[0];
    if (first) look(first.id);
    const room = el("div", { className: "hell-map-room" }, this.sheet(sights), told);
    room.addEventListener("click", ({ target }) => {
      if (target === room) emit(model.back.intent);
    });
    // As in any dialog, keys are not the camera's of the camp behind it.
    const element = el("div", { className: "hell-map", attrs: { role: "dialog", "data-testid": "map-screen", "aria-label": model.heading, tabindex: "-1" } }, room, foot);
    return { element, lookedAt: () => looked };
  }

  /** The map itself, with all there is to look at laid over its picture. */
  private sheet(sights: readonly Sight[]): HTMLElement {
    const drawing = this.drawing();
    const picture = drawing.map(this.picture.url, this.picture.colours);
    picture.classList.add("hell-map-picture");
    const lit = sights.flatMap((sight) => (sight.covering && !sight.isShut ? [{ covering: sight.covering, place: this.placeOf(sight) }] : []));
    const sheet = el("div", { className: `hell-map-sheet ${drawing.className}` }, picture);
    for (const sight of sights) if (sight.covering && sight.isShut) sheet.append(this.darkened(sight.covering, this.placeOf(sight)));
    sheet.append(el("div", { className: "coverings" }, ...lit.map(({ covering }) => covering)), ...sights.map((sight) => this.named(sight)), ...sights.flatMap((sight) => this.keyOn(sight)));
    sheet.style.setProperty("--ratio", String(this.picture.wide / this.picture.high));
    new ResizeObserver(() => {
      const scale = sheet.clientWidth / this.picture.wide;
      for (const { covering, place } of lit) coverSpots(covering, place?.outline.map(({ x, y }) => ({ x: x * scale, y: y * scale })) ?? []);
    }).observe(sheet);
    return sheet;
  }

  private placeOf({ id, button }: Sight): LevelPlace | undefined {
    return (button.dataset["level"] === undefined ? this.picture.districts : this.picture.levels)[id];
  }

  /** Lays what covers a level that is shut over all of it. */
  private darkened(covering: HTMLElement, place: LevelPlace | undefined): HTMLElement {
    covering.style.clipPath = `polygon(${(place?.outline ?? []).map((spot) => this.shareOf(spot).join(" ")).join(", ")})`;
    return covering;
  }

  /** Puts a name where the picture has room for it. */
  private named(sight: Sight): HTMLElement {
    const place = this.placeOf(sight);
    if (place) {
      const [left, top] = this.shareOf(place.name);
      Object.assign(sight.button.style, { left, top, maxWidth: this.shareOf({ x: place.name.wide, y: 0 })[0] });
    }
    return sight.button;
  }

  /** Lays the slip that shows what opens a level where the picture has a place for it. */
  private keyOn(sight: Sight): readonly HTMLElement[] {
    const at = this.placeOf(sight)?.key;
    if (!sight.key || !at) return [];
    const [left, top] = this.shareOf(at);
    Object.assign(sight.key.style, { left, top });
    return [sight.key];
  }

  /** How far across the picture a spot is, and how far down. */
  private shareOf({ x, y }: Spot): readonly [string, string] {
    const share = (part: number, whole: number) => `${((100 * part) / whole).toFixed(2)}%`;
    return [share(x, this.picture.wide), share(y, this.picture.high)];
  }
}

function mark({ button, covering, key }: Sight, isLookedAt: boolean): void {
  for (const each of [button, covering, key]) each?.classList.toggle("selected", isLookedAt);
  button.setAttribute("aria-pressed", String(isLookedAt));
}
