// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PageLayer } from "../../../../src/presentation/dom/ui/pageLayer";
import type { Spoken } from "../../../../src/presentation/speech/speech";
import type { HeadSeen } from "../../../../src/presentation/speech/wordsOver";
import { WordsOver } from "../../../../src/presentation/speech/wordsOver";

const PICTURE = { width: 800, height: 600 };
const line = (by: string, words: string, isEnding = false): Spoken => ({ key: `${by} ${words}`, by, words, isEnding });

let layer: PageLayer;
let words: WordsOver;
let heads: Record<string, HeadSeen | null>;
const show = (...spoken: Spoken[]) => words.show(spoken, (id) => heads[id] ?? null, PICTURE);
const written = () => [...layer.element.querySelectorAll<HTMLElement>("[data-testid=spoken]")];
const read = () => written().map(({ dataset, textContent }) => [dataset["by"], textContent]);

beforeEach(() => {
  layer = new PageLayer();
  words = new WordsOver(layer);
  heads = { a: { spot: { x: 100, y: 200 }, isNamed: false }, b: { spot: { x: 500, y: 300 }, isNamed: true } };
});

describe("words over people's heads", () => {
  it("stand over whoever says them, go where they go, and are gone once they are said", () => {
    show(line("a", "Hot today."), line("b", "Hotter tomorrow."));
    expect(read()).toEqual([["a", "Hot today."], ["b", "Hotter tomorrow."]]);
    const [first] = written();
    expect(first?.style.transform).toContain("translate(100px, 200px)");
    heads["a"] = { spot: { x: 140, y: 210 }, isNamed: false };
    show(line("a", "Hot today."));
    expect(written()).toEqual([first]);
    expect(first?.style.transform).toContain("translate(140px, 210px)");
    show();
    expect(read()).toEqual([]);
  });

  it("stand clear of a name that hangs there, and show as they begin to go", () => {
    show(line("a", "Yes."), line("b", "No.", true));
    const has = (name: string) => written().map(({ classList }) => classList.contains(name));
    expect(has("over-name")).toEqual([false, true]);
    expect(has("ending")).toEqual([false, true]);
  });

  it("go up out of the way of what is said after them by somebody close by, and come down again once that is over", () => {
    // A page that lays nothing out has everything take no room.
    const WIDE = 120;
    const HIGH = 30;
    for (const [name, size] of [["offsetWidth", WIDE], ["offsetHeight", HIGH]] as const) vi.spyOn(HTMLElement.prototype, name, "get").mockReturnValue(size);
    heads = { asks: { spot: { x: 300, y: 200 }, isNamed: false }, answers: { spot: { x: 360, y: 210 }, isNamed: false }, far: { spot: { x: 600, y: 205 }, isNamed: false } };
    /** How far each has gone up, by who says it. */
    const lifts = (): Record<string, number> => Object.fromEntries(written().map(({ dataset, style }) => [dataset["by"], Math.abs(Number.parseFloat(style.translate.split(" ")[1] ?? "0"))]));
    const [question, answer, aside] = [line("asks", "Anything?"), line("answers", "No."), line("far", "Hot today.")];
    show(question);
    expect(lifts()).toEqual({ asks: 0 });
    show(question, answer, aside);
    expect(lifts()).toMatchObject({ answers: 0, far: 0 });
    expect(200 - lifts()["asks"]!).toBeLessThanOrEqual(210 - HIGH);
    show(question, aside);
    expect(lifts()).toEqual({ asks: 0, far: 0 });
    // Three at once: each clear of both others.
    heads["far"] = { spot: { x: 330, y: 205 }, isNamed: false };
    show(question, answer, aside);
    const feet = Object.entries(lifts()).map(([by, lift]) => heads[by]!.spot.y - lift).toSorted((one, other) => one - other);
    expect(Math.min(feet[1]! - feet[0]!, feet[2]! - feet[1]!)).toBeGreaterThanOrEqual(HIGH);
    vi.restoreAllMocks();
  });

  it("aren't there for somebody who isn't seen, or whose head is out of the picture", () => {
    heads = { a: null, b: { spot: { x: 900, y: 300 }, isNamed: false } };
    show(line("a", "Yes."), line("b", "No."), line("nobody", "Maybe."));
    expect(read()).toEqual([]);
  });

  it("are told to whoever can't see them, once they are said", () => {
    show(line("a", "Hot today."));
    expect(written()[0]?.getAttribute("role")).toBe("status");
  });
});
