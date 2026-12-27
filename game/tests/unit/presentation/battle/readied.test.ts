import { describe, expect, it, vi } from "vitest";
import { Readied } from "../../../../src/presentation/battle/babylon/readied";

describe("things made ready once each", () => {
  it("begins on a thing as it is first asked for, and has it from then on", async () => {
    const things = new Readied<string>();
    const make = vi.fn(() => Promise.resolve("made"));
    expect(things.lacks("a")).toBe(true);
    expect([things.ask("a", make), things.ask("a", make)]).toEqual(["waiting", "waiting"]);
    expect(things.coming).toEqual(["a"]);
    await things.settled();
    expect(things.ask("a", make)).toBe("made");
    expect(make).toHaveBeenCalledOnce();
    expect([things.lacks("a"), things.coming, things.made]).toEqual([false, [], ["made"]]);
  });

  it("neither waits for a thing that couldn't be made nor tries again", async () => {
    const things = new Readied<string>();
    const make = vi.fn(() => Promise.reject(new Error("no such file")));
    things.ask("a", make);
    await things.settled();
    expect(things.ask("a", make)).toBeNull();
    expect(make).toHaveBeenCalledOnce();
    expect([things.lacks("a"), things.made]).toEqual([false, []]);
  });
});
