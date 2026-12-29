// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SmoothSheets } from "../../../../src/presentation/dom/board/sheetDrawing";
import type { HandTools } from "../../../../src/presentation/dom/map/drawn/penAndBrush";
import { PenAndBrush } from "../../../../src/presentation/dom/map/drawn/penAndBrush";
import type { MapPicture } from "../../../../src/presentation/dom/map/mapPicture";
import type { Picture } from "../../../../src/presentation/picture";
import { bare, finished, HIGH, WIDE } from "./inkedPictures";

/** Milliseconds between two frames of the page. */
const FRAME = 50;
/** More frames than any level takes to be drawn. */
const ENOUGH = 1000;
const PICTURE: MapPicture = { rollUrl: "roll.webp", wide: WIDE, high: HIGH * 2, colours: [], levels: {}, districts: {} };
const CHANGE = { was: "outskirts.webp", is: "dis.webp", from: HIGH, to: HIGH * 2 } as const;
const PICTURES: Readonly<Record<string, Picture>> = { [CHANGE.is]: finished, [CHANGE.was]: bare };

let now: number;
let frames: ((now: number) => void)[];
let loaded: string[];
let heard: string[];
let screen: HTMLElement;
let sheet: HTMLElement;
let name: HTMLElement;
let mark: HTMLElement;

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
  sounds: { pen: () => heard.push("pen"), brush: () => heard.push("brush") },
  ...more,
});

const NEW = () => ({ picture: PICTURE, change: CHANGE, screen, sheet, spread: sheet.firstElementChild as HTMLElement, names: [name], marks: [mark] });
const put = (own = tools()) => new PenAndBrush(own).put({ ...NEW(), drawing: new SmoothSheets(own) });
/** Put on a map that lies before the player as soon as nothing on it gives away what is to come. */
const begun = async (own = tools()) => {
  const coming = put(own);
  await coming.isHidden;
  coming.begin();
};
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
const isAllThere = () => !isBeingDrawn() && !isHidden(name) && !isHidden(mark) && name.style.clipPath === "" && sheet.querySelector(".hell-map-film, .hell-map-tool") === null;
/** How much of a tool is seen. */
const there = (tool: "quill" | "brush") => Number(sheet.querySelector<HTMLElement>(`.hell-map-${tool}`)?.style.opacity ?? 0);

beforeEach(() => {
  [now, frames, loaded, heard] = [0, [], [], []];
  document.body.innerHTML = '<div><div class="sheet"><div><canvas class="hell-map-picture"></canvas><button>Dis</button><button>Tax House</button></div></div></div>';
  screen = document.body.firstElementChild as HTMLElement;
  sheet = screen.firstElementChild as HTMLElement;
  [name, mark] = sheet.querySelectorAll("button") as unknown as [HTMLElement, HTMLElement];
  // Nothing is laid out here: the words stand on one line of their own.
  Range.prototype.getClientRects = () => [{ left: 0, right: 60, top: 0, bottom: 20 }] as unknown as DOMRectList;
});
afterEach(() => vi.restoreAllMocks());

describe("a pen and a brush that put on the map what is new", () => {
  it("has none of it seen from the first moment on, and says when a map can be shown that gives nothing away", async () => {
    const coming = put();
    expect([isHidden(name), isHidden(mark)]).toEqual([true, true]);
    expect(sheet.querySelector(".hell-map-film")).toBeNull();
    await coming.isHidden;
    expect(sheet.querySelector(".hell-map-picture + .hell-map-film")).not.toBeNull();
    expect([isHidden(name), isHidden(mark)]).toEqual([true, true]);
    expect(frames, "nothing moves before the player sees the map").toEqual([]);
    coming.begin();
    expect(frames).toHaveLength(1);
  });

  it("draws and names all of it before any of it is painted, marks what is dry, and leaves all of it there", async () => {
    await begun();
    const came: string[] = [];
    const comes = (what: string, isThere: boolean) => {
      if (isThere && !came.includes(what)) came.push(what);
    };
    const letters = new Set<string>();
    let isNamedBefore = true;
    for (let frame = 0; frame < ENOUGH && goOn(); frame += 1) {
      comes("quill", there("quill") > 0);
      comes("name", !isHidden(name));
      comes("brush", there("brush") > 0);
      comes("mark", !isHidden(mark));
      if (!isHidden(name)) letters.add(name.style.clipPath);
      if (there("brush") === 1 && there("quill") > 0) isNamedBefore = false;
    }
    expect(came).toEqual(["quill", "name", "brush", "mark"]);
    expect(isNamedBefore, "the brush paints only once the quill is gone").toBe(true);
    expect(letters.size, "letter by letter").toBeGreaterThan(5);
    expect(isAllThere()).toBe(true);
  });

  it("is heard as each works, the pen first and then the brush, not as they come and go", async () => {
    await begun();
    goOn();
    expect(heard).toEqual([]);
    for (let frame = 0; frame < ENOUGH && goOn(); frame += 1);
    expect(heard).toEqual(heard.toSorted((a, b) => Number(a === "brush") - Number(b === "brush")));
    for (const tool of ["pen", "brush"]) expect(heard.filter((each) => each === tool).length).toBeGreaterThan(2);
  });

  it.each(["click", "keydown"])("has all of it there at once at a %s, whether it has begun or not", async (type) => {
    const coming = put();
    screen.dispatchEvent(new Event(type));
    expect(isAllThere()).toBe(true);
    await coming.isHidden;
    coming.begin();
    expect(isAllThere()).toBe(true);
    expect(frames).toEqual([]);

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

  it("hears a key wherever the keyboard is, as what had it may be gone with the map before, but none once it is off the page", () => {
    const dialog = document.body.appendChild(document.createElement("div"));
    dialog.append(screen);
    put();
    dialog.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true }));
    expect(isAllThere()).toBe(true);

    const heard = vi.fn();
    document.body.addEventListener("keydown", heard);
    put();
    screen.remove();
    dialog.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true }));
    expect(heard).toHaveBeenCalledOnce();
  });

  it("goes on while a key is held that was down before", () => {
    put();
    screen.dispatchEvent(new KeyboardEvent("keydown", { repeat: true }));
    expect(isBeingDrawn()).toBe(true);
  });

  it("stops once the map is put away", async () => {
    await begun();
    goOn();
    screen.remove();
    goOn();
    expect(goOn()).toBe(false);
  });

  it("simply has it there for whoever wants nothing to move", async () => {
    await begun(tools({ isStill: () => true }));
    expect(isAllThere()).toBe(true);
    expect(loaded).toEqual([]);
  });

  it.each([
    ["a picture is missing", { loadImage: () => Promise.reject(new Error("gone")) }],
    ["the browser draws none", { makeCanvas: () => Object.assign(document.createElement("canvas"), { getContext: () => null }) as unknown as HTMLCanvasElement }],
  ])("simply has it there where %s", async (_, more) => {
    await begun(tools(more));
    expect(isAllThere()).toBe(true);
    expect(frames).toEqual([]);
  });

  describe("with something more that is likely to come next", () => {
    const NEXT = { ...CHANGE, was: CHANGE.is, is: "river-of-blood.webp" } as const;
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it("gets it ready beforehand, once", async () => {
      const own = tools();
      const hand = new PenAndBrush(own);
      hand.prepare(PICTURE, CHANGE);
      expect(loaded).toEqual([]);
      await vi.runAllTimersAsync();
      expect(loaded).toEqual([CHANGE.is, CHANGE.was]);
      await hand.put({ ...NEW(), drawing: new SmoothSheets(own) }).isHidden;
      expect(loaded).toHaveLength(2);
    });

    it("does so only once what is being drawn is there, as nothing may move meanwhile", async () => {
      const own = tools();
      const hand = new PenAndBrush(own);
      const coming = hand.put({ ...NEW(), drawing: new SmoothSheets(own) });
      await coming.isHidden;
      hand.prepare(PICTURE, NEXT);
      coming.begin();
      goOn();
      await vi.runAllTimersAsync();
      expect(loaded).not.toContain(NEXT.is);
      screen.click();
      await vi.runAllTimersAsync();
      expect(loaded).toContain(NEXT.is);
    });
  });
});
