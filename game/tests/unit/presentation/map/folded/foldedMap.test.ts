// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SmoothSheets } from "../../../../../src/presentation/dom/board/sheetDrawing";
import { FoldArt } from "../../../../../src/presentation/dom/map/folded/foldArt";
import type { FoldTools, HowFolded } from "../../../../../src/presentation/dom/map/folded/foldedMap";
import { FoldedMap } from "../../../../../src/presentation/dom/map/folded/foldedMap";
import { WHEN } from "../../../../../src/presentation/dom/map/folded/sealBreaking";
import { LIES_STILL } from "../../../../../src/presentation/dom/map/folded/swing";
import { Hurry } from "../../../../../src/presentation/dom/map/hurry";
import { MAP_PICTURE } from "../../board/sheetFixtures";

/** Seconds between two frames of the page. */
const FRAME = 0.05;
const LEVELS = Object.values(MAP_PICTURE.levels);

let now: number;
let waiting: ((now: number) => void)[];
let heard: string[];
let loaded: string[];
let laidOut: (() => void)[];
let across: number;
let place: HTMLElement;
let relic: HTMLElement;
/** The map made last, whether all of it is there yet or not. */
let onPage: FoldedMap | null;

/** A canvas on which everything can be drawn, and that is paper all over whenever it is asked. */
function canvas(width: number, height: number): HTMLCanvasElement {
  const element = Object.assign(document.createElement("canvas"), { width, height });
  const known: Readonly<Record<string, unknown>> = {
    canvas: element,
    getImageData: (_x: number, _y: number, wide: number, high: number) => ({ width: wide, height: high, data: new Uint8ClampedArray(wide * high * 4).fill(200) }),
    createImageData: (wide: number, high: number) => ({ width: wide, height: high, data: new Uint8ClampedArray(wide * high * 4) }),
    createRadialGradient: () => ({ addColorStop: () => undefined }),
  };
  const context = new Proxy({}, { get: (_, name) => known[String(name)] ?? (() => undefined), set: () => true });
  return Object.assign(element, { getContext: () => context }) as unknown as HTMLCanvasElement;
}
const tools = (more: Partial<FoldTools> = {}): FoldTools => ({
  makeCanvas: canvas,
  loadImage: (url) => (loaded.push(url), Promise.resolve(Object.defineProperties(new Image(), { naturalWidth: { value: MAP_PICTURE.wide }, naturalHeight: { value: MAP_PICTURE.high } }))),
  nextFrame: (callback) => waiting.push(callback),
  pace: (apart) => [apart],
  isStill: () => false,
  sounds: { wax: () => heard.push("wax"), skin: () => heard.push("skin") },
  ...more,
});

const at = (selector: string) => place.querySelector<HTMLElement>(selector);
/** A map on the page that is folded so, once all of it is there. */
async function folded(how: Partial<HowFolded> = {}, own = tools()): Promise<FoldedMap> {
  place.innerHTML = '<div class="table"><div class="sheet"><div class="hell-map-open"><div class="creases"></div></div><button class="hell-map-below"></button></div></div>';
  const [table, sheet, open, creases, seal] = [".table", ".sheet", ".hell-map-open", ".creases", ".hell-map-below"].map(at) as [HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement];
  const map = onPage = new FoldedMap({ table, sheet, open, creases, seal, hears: place }, { at: 0, from: 0, isKnown: true, relic: null, begins: 0, began: 0, moved: 0, ...how }, (wide) => new FoldArt(MAP_PICTURE, wide, new SmoothSheets(own), own), 1, own);
  for (const tell of laidOut.splice(0)) tell();
  await map.isThere;
  return map;
}
const soon = () => new Promise((resolve) => setTimeout(resolve));
/** Has so many seconds go by; whether anything still moves. */
async function goOn(seconds: number): Promise<boolean> {
  for (let passed = 0; passed < seconds - 1e-9; passed += FRAME) {
    await soon();
    now += FRAME * 1000;
    for (const callback of waiting.splice(0)) callback(now);
  }
  await soon();
  return waiting.length > 0;
}
/** Whether something that is to come has. */
function whether(coming: Promise<void>): () => boolean {
  let hasCome = false;
  void coming.then(() => (hasCome = true));
  return () => hasCome;
}
const isOpenTo = () => Number(at(".sheet")?.style.getPropertyValue("--open"));
const creases = () => place.querySelectorAll(".hell-map-crease").length;

beforeEach(() => {
  [now, waiting, heard, loaded, laidOut, across, onPage] = [0, [], [], [], [], MAP_PICTURE.wide, null];
  document.body.innerHTML = "<section></section>";
  place = document.body.firstElementChild as HTMLElement;
  relic = document.createElement("i");
  vi.stubGlobal(
    "ResizeObserver",
    class {
      private readonly tell: () => void;
      constructor(tell: () => void) {
        this.tell = tell;
      }
      observe(): void {
        if (!laidOut.includes(this.tell)) laidOut.push(this.tell);
      }
    },
  );
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(() => across);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("a map that lies there folded", () => {
  it("lies open to its fold, with what is folded over it, and a trace of every fold undone before", async () => {
    await folded({ at: 2, from: 2 });
    expect(isOpenTo()).toBeLessThan(LEVELS[2]!.foot);
    expect(isOpenTo()).toBeGreaterThan(LEVELS[2]!.fold!.top);
    expect(at(".hell-map-parcel")).not.toBeNull();
    expect(creases()).toBe(2);
    expect(at(".hell-map-below .hell-map-wax")).not.toBeNull();
  });

  it("shows which seal it is only once the band knows what breaks it", async () => {
    await folded({ isKnown: false });
    expect(loaded).toContain(MAP_PICTURE.wax.sootyUrl);
    expect(loaded).not.toContain(LEVELS[0]!.fold!.seal.url);
    await folded();
    expect(loaded).toContain(LEVELS[0]!.fold!.seal.url);
  });

  it("lies open to its end at the bottom of hell", async () => {
    const bottom = LEVELS.length - 1;
    await folded({ at: bottom, from: bottom });
    expect(isOpenTo()).toBe(MAP_PICTURE.high);
    expect(at(".hell-map-parcel")).toBeNull();
    expect(creases()).toBe(bottom);
  });

  it("is as large as the page shows it", async () => {
    await folded();
    const wide = () => (at(".hell-map-parcel") as HTMLCanvasElement).width;
    const before = wide();
    across *= 2;
    await folded();
    expect(wide()).toBeGreaterThan(before * 1.8);
  });

  it("is simply open as far as the band knows it where the browser draws nothing or a picture is gone", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    for (const more of [{ makeCanvas: () => Object.assign(document.createElement("canvas"), { getContext: () => null }) as unknown as HTMLCanvasElement }, { loadImage: () => Promise.reject(new Error("gone")) }]) {
      const map = await folded({ at: 1 }, tools(more));
      await map.begin(new Hurry(place));
      await map.breakSeal(place, new Hurry(place));
      expect(at(".hell-map-parcel, .seal-breaking")).toBeNull();
      expect(waiting).toEqual([]);
    }
  });
});

describe("a fold that comes down", () => {
  const next = { at: 1, from: 0, begins: 100 } as const;

  it("lies as it did until it is let go of, with no seal to click yet, and then swings down and lies still", async () => {
    const map = await folded(next);
    const before = isOpenTo();
    expect(before).toBeLessThan(LEVELS[0]!.foot);
    expect(at(".hell-map-below")?.classList).toContain("folded-away");
    expect(creases()).toBe(0);
    const isDown = whether(map.begin(new Hurry(place)));
    await goOn(LIES_STILL - 2 * FRAME);
    expect(at(".hell-map-swinging")).not.toBeNull();
    expect(at(".hell-map-parcel")).toBeNull();
    expect(isDown()).toBe(false);
    await goOn(4 * FRAME);
    expect(isDown()).toBe(true);
    expect(at(".hell-map-swinging")).toBeNull();
    expect(at(".hell-map-parcel")).not.toBeNull();
    expect(at(".hell-map-below")?.classList).not.toContain("folded-away");
    expect(isOpenTo()).toBeGreaterThan(LEVELS[0]!.foot);
    expect(creases()).toBe(1);
    expect(heard).toEqual(["skin"]);
  });

  it.each([
    ["whoever is in a hurry", tools, (hurry: HTMLElement) => hurry.click()],
    ["whoever wants nothing to move", () => tools({ isStill: () => true }), () => undefined],
  ])("is down at once for %s", async (_, own, ask) => {
    const map = await folded(next, own());
    const hurry = new Hurry(place);
    ask(place);
    await map.begin(hurry);
    expect(at(".hell-map-below")?.classList).not.toContain("folded-away");
    expect(creases()).toBe(1);
    expect(heard).toEqual([]);
  });

  it("stops where the map is put away meanwhile", async () => {
    const map = await folded(next);
    void map.begin(new Hurry(place));
    await goOn(0.3);
    at(".table")?.remove();
    expect(await goOn(2 * FRAME)).toBe(false);
  });
});

describe("a seal that is broken", () => {
  it("lies there with the relic pressed to it, cracks, lets go of the fold and falls away", async () => {
    const map = await folded({ relic });
    const hasLetGo = whether(map.breakSeal(place, new Hurry(place)));
    await goOn(WHEN.cracks - 0.1);
    expect(at(".seal-breaking")?.contains(relic)).toBe(true);
    expect(at(".hell-map-below")?.classList).toContain("breaking");
    expect([hasLetGo(), heard]).toEqual([false, []]);
    await goOn(WHEN.letsGo - WHEN.cracks + 0.3);
    expect([hasLetGo(), heard]).toEqual([true, ["wax"]]);
    expect(at(".seal-breaking"), "its pieces still fall").not.toBeNull();
    await goOn(WHEN.gone - WHEN.letsGo);
    expect(at(".seal-breaking")).toBeNull();
    expect(waiting).toEqual([]);
  });

  it("breaks before the player's eyes even if they press the relic to it before all of the map can be seen", async () => {
    const pictures = Promise.withResolvers<void>();
    const { loadImage, ...own } = tools();
    const isFolded = folded({ relic }, { ...own, loadImage: (url) => pictures.promise.then(() => loadImage(url)) });
    await soon();
    const hasLetGo = whether(onPage!.breakSeal(place, new Hurry(place)));
    await soon();
    expect([hasLetGo(), at(".seal-breaking")]).toEqual([false, null]);
    pictures.resolve();
    await isFolded;
    await goOn(FRAME);
    expect(at(".seal-breaking")).not.toBeNull();
    await goOn(WHEN.gone + FRAME);
    expect(hasLetGo()).toBe(true);
  });

  it("is gone at once for whoever is in a hurry", async () => {
    const map = await folded({ relic });
    const hasLetGo = whether(map.breakSeal(place, new Hurry(place)));
    await goOn(0.5);
    place.click();
    await soon();
    expect([hasLetGo(), at(".seal-breaking")]).toEqual([true, null]);
    expect(await goOn(FRAME)).toBe(false);
  });

  it("breaks for no band without the relic, and shows nothing of it to whoever wants nothing to move", async () => {
    await (await folded()).breakSeal(place, new Hurry(place));
    await (await folded({ relic }, tools({ isStill: () => true }))).breakSeal(place, new Hurry(place));
    expect(at(".seal-breaking")).toBeNull();
    expect(heard).toEqual([]);
  });
});
