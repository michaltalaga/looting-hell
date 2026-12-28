// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SmoothSheets } from "../../../../src/presentation/dom/board/sheetDrawing";
import type { HandTools } from "../../../../src/presentation/dom/map/drawn/quillHand";
import { QuillHand } from "../../../../src/presentation/dom/map/drawn/quillHand";
import type { MapPicture } from "../../../../src/presentation/dom/map/mapPicture";
import type { Picture } from "../../../../src/presentation/picture";
import { bare, finished, HIGH, WIDE } from "./inkedPictures";

/** Milliseconds between two frames of the page. */
const FRAME = 50;
/** More frames than any level takes to be drawn. */
const ENOUGH = 1000;
const PICTURE: MapPicture = { url: "hell.webp", bareUrl: "bare.webp", rollUrl: "roll.webp", wide: WIDE, high: HIGH * 2, colours: [], levels: {}, districts: {} };
const PICTURES: Readonly<Record<string, Picture>> = { [PICTURE.url]: finished, [PICTURE.bareUrl]: bare };

let now: number;
let frames: ((now: number) => void)[];
let loaded: string[];
let scratches: number;
let screen: HTMLElement;
let sheet: HTMLElement;
let name: HTMLElement;
let strip: HTMLElement;

/** A canvas that knows only which picture was drawn on it. */
function canvas(): HTMLCanvasElement {
  let seen = "";
  const context = {
    drawImage: ({ alt }: HTMLImageElement) => (seen = alt),
    getImageData: () => ({ ...PICTURES[seen], data: PICTURES[seen]?.pixels }),
    createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
    putImageData: () => undefined,
  };
  return Object.assign(document.createElement("canvas"), { getContext: () => context }) as unknown as HTMLCanvasElement;
}

const tools = (more: Partial<HandTools> = {}): HandTools => ({
  makeCanvas: canvas,
  loadImage(url) {
    loaded.push(url);
    return Promise.resolve(Object.assign(new Image(), { alt: url }));
  },
  nextFrame: (callback) => frames.push(callback),
  pace: (apart) => [apart],
  isStill: () => false,
  scratches: () => (scratches += 1),
  ...more,
});

const put = (own = tools()) => new QuillHand(own).put({ picture: PICTURE, band: { from: HIGH, to: HIGH * 2 }, drawing: new SmoothSheets(own), screen, sheet, spread: sheet.firstElementChild as HTMLElement, names: [name], strips: [strip] });
/** Until the pictures are there and the pen is ready. */
const begun = () => vi.waitFor(() => expect(frames).toHaveLength(1));
/** Goes on by a frame; whether anything is still to come. */
const goOn = () => {
  now += FRAME;
  const next = frames;
  frames = [];
  for (const frame of next) frame(now);
  return frames.length > 0;
};
const isHidden = (element: HTMLElement) => element.classList.contains("undrawn");
const isBeingDrawn = () => sheet.classList.contains("being-drawn");
const isAllThere = () => !isBeingDrawn() && !sheet.classList.contains("waits") && !isHidden(name) && !isHidden(strip) && name.style.clipPath === "" && sheet.querySelector(".hell-map-film, .hell-map-quill") === null;

beforeEach(() => {
  [now, frames, loaded, scratches] = [0, [], [], 0];
  document.body.innerHTML = '<div><div class="sheet"><div><canvas class="hell-map-picture"></canvas><button>Dis</button><button>Tax House</button></div></div></div>';
  screen = document.body.firstElementChild as HTMLElement;
  sheet = screen.firstElementChild as HTMLElement;
  [name, strip] = sheet.querySelectorAll("button") as unknown as [HTMLElement, HTMLElement];
  // Nothing is laid out here: the words stand on one line of their own.
  Range.prototype.getClientRects = () => [{ left: 0, right: 60, top: 0, bottom: 20 }] as unknown as DOMRectList;
});
afterEach(() => vi.restoreAllMocks());

describe("a quill that draws what is new on the map", () => {
  it("has none of it seen from the first moment on, and the map not unroll before it is ready to draw", async () => {
    put();
    expect([isHidden(name), isHidden(strip)]).toEqual([true, true]);
    expect(sheet.classList).toContain("waits");
    await begun();
    expect(sheet.classList).not.toContain("waits");
    expect(sheet.querySelector(".hell-map-picture + .hell-map-film")).not.toBeNull();
    expect([isHidden(name), isHidden(strip)]).toEqual([true, true]);
  });

  it("lays on the strips once their places are painted, writes the name after that, and leaves all of it there", async () => {
    put();
    await begun();
    const came: string[] = [];
    let shown = "";
    for (let frame = 0; frame < ENOUGH && goOn(); frame += 1) {
      if (!isHidden(strip) && !came.includes("strip")) came.push("strip");
      if (!isHidden(name) && !came.includes("name")) came.push("name");
      if (name.style.clipPath !== shown && !isHidden(name)) came.push("letters");
      shown = name.style.clipPath;
    }
    expect(came.slice(0, 2)).toEqual(["strip", "name"]);
    expect(came.filter((what) => what === "letters").length, "letter by letter").toBeGreaterThan(5);
    expect(isAllThere()).toBe(true);
  });

  it("scratches as it draws, not as it comes and goes", async () => {
    put();
    await begun();
    goOn();
    expect(scratches).toBe(0);
    for (let frame = 0; frame < ENOUGH && goOn(); frame += 1);
    expect(scratches).toBeGreaterThan(3);
  });

  it.each(["click", "keydown"])("has all of it there at once at a %s, whether it has begun or not", async (type) => {
    put();
    screen.dispatchEvent(new Event(type));
    expect(isAllThere()).toBe(true);
    await vi.waitFor(() => expect(loaded).toHaveLength(2));
    expect(frames).toEqual([]);

    put();
    await begun();
    goOn();
    screen.dispatchEvent(new Event(type));
    expect(isAllThere()).toBe(true);
    expect(goOn(), "and nothing more comes").toBe(false);
    expect(isAllThere()).toBe(true);
  });

  it("takes a click or a key that hurries it for no more than that, but one on a button for that too", () => {
    const heard: string[] = [];
    for (const type of ["click", "keydown"]) document.body.addEventListener(type, () => heard.push(type));
    const back = screen.appendChild(document.createElement("button"));
    for (const type of ["click", "keydown"]) {
      put();
      sheet.dispatchEvent(new Event(type, { bubbles: true }));
      expect(isAllThere()).toBe(true);
      expect(heard).toEqual([]);
    }
    put();
    back.click();
    expect(isAllThere()).toBe(true);
    expect(heard).toEqual(["click"]);
    screen.click();
    expect(heard, "and once it is drawn, for what it is").toEqual(["click", "click"]);
  });

  it("goes on while a key is held that was down before", () => {
    put();
    screen.dispatchEvent(new KeyboardEvent("keydown", { repeat: true }));
    expect(isBeingDrawn()).toBe(true);
  });

  it("stops once the map is put away", async () => {
    put();
    await begun();
    goOn();
    screen.remove();
    goOn();
    expect(goOn()).toBe(false);
  });

  it("simply has it there for whoever wants nothing to move", () => {
    put(tools({ isStill: () => true }));
    expect(isAllThere()).toBe(true);
    expect(loaded).toEqual([]);
  });

  it.each([
    ["a picture is missing", { loadImage: () => Promise.reject(new Error("gone")) }],
    ["the browser draws none", { makeCanvas: () => Object.assign(document.createElement("canvas"), { getContext: () => null }) as unknown as HTMLCanvasElement }],
  ])("simply has it there where %s", async (_, more) => {
    put(tools(more));
    await vi.waitFor(() => expect(isAllThere()).toBe(true));
    expect(frames).toEqual([]);
  });

  it("gets ready beforehand what is likely to come next, once", async () => {
    vi.useFakeTimers();
    const own = tools();
    const hand = new QuillHand(own);
    hand.prepare(PICTURE, { from: HIGH, to: HIGH * 2 });
    expect(loaded).toEqual([]);
    vi.runAllTimers();
    vi.useRealTimers();
    expect(loaded).toEqual([PICTURE.url, PICTURE.bareUrl]);
    hand.put({ picture: PICTURE, band: { from: HIGH, to: HIGH * 2 }, drawing: new SmoothSheets(own), screen, sheet, spread: sheet.firstElementChild as HTMLElement, names: [name], strips: [strip] });
    await begun();
    expect(loaded).toHaveLength(2);
  });
});
