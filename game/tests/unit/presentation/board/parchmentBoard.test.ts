// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { ParchmentBoard } from "../../../../src/presentation/dom/board/parchmentBoard";
import type { PaintTools } from "../../../../src/presentation/dom/board/parchmentBoard";
import { hangOf } from "../../../../src/presentation/dom/board/sheetHang";
import { wrapped } from "../../../../src/presentation/dom/board/sheetPainter";
import { mission } from "../camp/campFixtures";

/** How wide a letter is on the stand-in canvas, in pixels. */
const LETTER = 10;

/** A canvas's context that writes down what is drawn and written with it. */
function recordingContext() {
  const drawn: unknown[] = [];
  const written: string[] = [];
  const known: Readonly<Record<string, unknown>> = {
    drawImage: (image: unknown) => drawn.push(image),
    fillText: (words: string) => written.push(words),
    measureText: (words: string) => ({ width: words.length * LETTER }),
    createRadialGradient: () => ({ addColorStop: () => undefined }),
  };
  const context = new Proxy({}, { get: (_, name) => known[String(name)] ?? (() => undefined), set: () => true }) as unknown as CanvasRenderingContext2D;
  return { context, drawn, written };
}

function tools(context: CanvasRenderingContext2D | null) {
  const asked: string[] = [];
  const made: { wide: number; high: number }[] = [];
  const paint: PaintTools = {
    makeCanvas(wide, high) {
      made.push({ wide, high });
      return Object.assign(document.createElement("canvas"), { getContext: () => context }) as HTMLCanvasElement;
    },
    loadImage(url) {
      asked.push(url);
      return Promise.resolve(Object.assign(new Image(), { alt: url }));
    },
  };
  return { paint, asked, made };
}

const MISSIONS = [mission("mill"), mission("vault")];

describe("the missions' sheets as a board in a scene shows them", () => {
  it("are one picture, a column for each: its parchment, its woodcut if it has one, its name, prize and guards", async () => {
    const { context, drawn, written } = recordingContext();
    const { paint, asked, made } = tools(context);
    const strip = await new ParchmentBoard(new Map([["vault", "vault.webp"]]), paint).strip(MISSIONS);
    expect(asked).toEqual([hangOf(0).paper, hangOf(1).paper, "vault.webp"]);
    expect(strip?.hangs).toEqual([hangOf(0), hangOf(1)]);
    const alone = tools(recordingContext().context);
    await new ParchmentBoard(new Map(), alone.paint).strip(MISSIONS.slice(0, 1));
    expect(made[0]?.wide).toBe(2 * (alone.made[0]?.wide ?? Number.NaN));
    expect(drawn.filter((image) => image instanceof HTMLImageElement).map((image) => image.alt)).toEqual([hangOf(0).paper, hangOf(1).paper, "vault.webp"]);
    for (const words of ["mill", "vault", "10 gold", "Guarded"]) expect(written.join(" ")).toContain(words);
  });

  it("are none in a browser that draws no canvas", async () => {
    expect(await new ParchmentBoard(new Map(), tools(null).paint).strip(MISSIONS)).toBeNull();
  });

  it("don't wait long for the page's fonts", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("document", Object.assign(document, { fonts: { load: () => new Promise(() => undefined) } }));
    const painting = new ParchmentBoard(new Map(), tools(recordingContext().context).paint).strip(MISSIONS);
    await vi.advanceTimersByTimeAsync(5000);
    expect(await painting).not.toBeNull();
    Reflect.deleteProperty(document, "fonts");
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("break a long line where the words would run off the sheet, and leave a word too long whole", () => {
    const widthOf = (words: string) => words.length;
    expect(wrapped("rob the old mill", 8, widthOf)).toEqual(["rob the", "old mill"]);
    expect(wrapped("unquestionably so", 8, widthOf)).toEqual(["unquestionably", "so"]);
  });
});
