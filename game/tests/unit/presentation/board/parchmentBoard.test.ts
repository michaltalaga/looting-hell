// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { GOLD_PICTURES } from "../../../../src/presentation/dom/paintedIcons";
import { hangOf } from "../../../../src/presentation/dom/board/sheetHang";
import { wrapped } from "../../../../src/presentation/dom/board/sheetPainter";
import { elementOf } from "../../../../src/presentation/dom/ui/pageSurface";
import { box } from "../../../../src/presentation/ui/pieces";
import { mission } from "../camp/campFixtures";
import { parchments, recordingContext, recordingTools } from "./sheetFixtures";

const MISSIONS = [mission("mill"), mission("vault")];

describe("the missions' sheets as a board in a scene shows them", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("are one picture, a column for each: its parchment, its print if it has one, its name and its prize, with the sign of gold before a sum, and no more", async () => {
    const { context, drawn, written } = recordingContext();
    const { paint, asked, made } = recordingTools(context);
    const strip = await parchments(new Map([["vault", "vault.webp"]]), paint).strip(MISSIONS);
    expect(asked).toEqual([hangOf(0).paper, hangOf(1).paper, "vault.webp", GOLD_PICTURES.painted]);
    expect(strip?.hangs).toEqual([hangOf(0), hangOf(1)]);
    const alone = recordingTools(recordingContext().context);
    await parchments(new Map(), alone.paint).strip(MISSIONS.slice(0, 1));
    expect(made[0]?.width).toBe(2 * (alone.made[0]?.width ?? Number.NaN));
    expect(drawn.filter((image) => image instanceof HTMLImageElement).map((image) => image.alt)).toEqual([hangOf(0).paper, GOLD_PICTURES.painted, hangOf(1).paper, GOLD_PICTURES.painted, "vault.webp"]);
    const words = written.map((line) => line.words).join(" ");
    for (const said of ["mill", "vault", "10"]) expect(words).toContain(said);
    expect(words).not.toContain("Guarded");
  });

  it("have the print of what somebody in the camp wants, where that is what a mission is told by", async () => {
    const wanted = { ...mission("mill"), print: "cauldron" };
    const { paint, asked } = recordingTools(recordingContext().context);
    const board = parchments(new Map([["mill", "mill.webp"], ["cauldron", "cauldron.webp"]]), paint);
    await board.strip([wanted]);
    expect(asked).toContain("cauldron.webp");
    expect(asked).not.toContain("mill.webp");
    expect(elementOf(board.notice(wanted, box({}))).querySelector(".quest-picture")).not.toBeNull();
  });

  it("show a prize that is no gold by its name alone, in the middle of its row", async () => {
    const xOf = async (prize: string, amount: string) => {
      const { context, drawn, written } = recordingContext();
      const { paint } = recordingTools(context);
      await parchments(new Map(), paint).strip([{ ...mission("mill"), reward: [prize] }]);
      return { x: written.find(({ words }) => words === amount)?.x ?? Number.NaN, pictures: drawn.length };
    };
    const [thing, sum] = [await xOf("cloak", "cloak"), await xOf("5–100 gold", "5–100")];
    expect(sum.pictures).toBe(thing.pictures + 1);
    expect(sum.x).toBeGreaterThan(thing.x);
  });

  it("are none in a browser that draws no canvas", async () => {
    expect(await parchments(new Map(), recordingTools(null).paint).strip(MISSIONS)).toBeNull();
  });

  it("don't wait long for the page's fonts", async () => {
    vi.useFakeTimers();
    Object.assign(document, { fonts: { load: () => new Promise(() => undefined) } });
    const painting = parchments(new Map(), recordingTools(recordingContext().context).paint).strip(MISSIONS);
    await vi.advanceTimersByTimeAsync(5000);
    expect(await painting).not.toBeNull();
    Reflect.deleteProperty(document, "fonts");
  });

  it("break a long line where the words would run off the sheet, into rows as even as can be, and leave a word too long whole", () => {
    const widthOf = (words: string) => words.length;
    expect(wrapped("rob the old mill", 8, widthOf)).toEqual(["rob the", "old mill"]);
    expect(wrapped("rob the old mill at", 16, widthOf)).toEqual(["rob the old", "mill at"]);
    expect(wrapped("rob it", 8, widthOf)).toEqual(["rob it"]);
    expect(wrapped("unquestionably so", 8, widthOf)).toEqual(["unquestionably", "so"]);
  });
});

describe("the mission's sheet beside a band that is back from it", () => {
  const told = () => box({}, "Victory");

  it("is its notice's, with its print and what came of it, and no more of what was promised", () => {
    const board = parchments(new Map([["vault", "vault.webp"]]), recordingTools(null).paint);
    const vault = { ...mission("vault"), description: "Full of teeth." };
    const [notice, outcome] = [board.notice(vault, box({})), board.outcome(vault, told())].map(elementOf) as [HTMLElement, HTMLElement];
    expect(outcome.className).toBe(notice.className);
    expect(outcome.querySelector(".quest-picture")).not.toBeNull();
    for (const said of [vault.name, "Victory"]) expect(outcome.textContent).toContain(said);
    for (const said of [vault.description, "Guarded"]) expect(outcome.textContent).not.toContain(said);
  });

  it("is there for a fight that was for no mission, too", () => {
    expect(elementOf(parchments(new Map(), recordingTools(null).paint).outcome(null, told())).textContent).toContain("Victory");
  });
});
