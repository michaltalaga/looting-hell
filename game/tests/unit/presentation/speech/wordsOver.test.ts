// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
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
