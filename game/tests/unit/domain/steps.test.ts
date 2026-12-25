import { describe, expect, it } from "vitest";
import type { Step, WentBack } from "../../../src/domain/steps";
import { wayTo } from "../../../src/domain/steps";

type Event = WentBack | { readonly type: "opened" } | { readonly type: "did"; readonly what: string };

const opened: Event = { type: "opened" };
const did = (what: string): Event => ({ type: "did", what });
const back = (to: number): Event => ({ type: "wentBack", to });
const stepsOf = (...events: readonly Event[]): readonly Step<Event>[] => events.map((event, index) => ({ number: index + 1, events: [event] }));
/** What happened on the way there. */
const wayOf = (steps: readonly Step<Event>[], number = steps.length) => wayTo(steps, number, "opened").flatMap(({ events }) => events.map((event) => (event.type === "did" ? event.what : event.type)));

describe("the way to a step", () => {
  it("is every step up to it, where nothing was gone back from", () => {
    expect(wayOf(stepsOf(opened, did("a"), did("b")))).toEqual(["opened", "a", "b"]);
    expect(wayOf(stepsOf(opened, did("a"), did("b")), 2)).toEqual(["opened", "a"]);
  });

  it("leaves out what was gone back from, and the going back", () => {
    expect(wayOf(stepsOf(opened, did("a"), did("b"), back(2), did("c")))).toEqual(["opened", "a", "c"]);
  });

  it("holds again what was gone back from, once that going back was itself taken back", () => {
    expect(wayOf(stepsOf(opened, did("a"), did("b"), back(1), did("c"), back(3), did("d")))).toEqual(["opened", "a", "b", "d"]);
  });

  it("begins at the latest opening, not at an earlier one", () => {
    expect(wayOf(stepsOf(opened, did("a"), opened, did("b")))).toEqual(["opened", "b"]);
  });

  it("refuses a step that isn't there, and one that goes back to itself or later", () => {
    expect(() => wayOf(stepsOf(opened), 2)).toThrow(Error);
    expect(() => wayOf(stepsOf(opened, back(2)))).toThrow(Error);
  });
});
