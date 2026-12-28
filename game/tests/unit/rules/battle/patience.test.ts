import { describe, expect, it } from "vitest";
import type { BattleFighter } from "../../../../src/domain/battle/battleState";
import type { Point } from "../../../../src/domain/battle/point";
import { Patience } from "../../../../src/rules/battle/freeWalk/patience";
import { fighterOf } from "../../support/battleFixtures";

const LOOK = 0.1;
const BOUND_FOR: Point = { x: 30, z: 30 };
type Waits = (fighter: BattleFighter, getOn: readonly BattleFighter[]) => boolean;

/** After how many seconds somebody's patience first ends, and whose, as these stand where they do at each moment; null while a minute passes. */
function firstEnd(places: Readonly<Record<string, (seconds: number) => Point>>, waits: Waits = () => false): { readonly id: string; readonly after: number } | null {
  const patience = new Patience();
  for (let seconds = 0; seconds < 60; seconds += LOOK) {
    const ended = patience.endsFor(Object.entries(places).map(([id, at]) => fighterOf(id, "south", { at: at(seconds), route: [BOUND_FOR] })), seconds, waits);
    if (ended) return { id: ended.id, after: seconds };
  }
  return null;
}

const standing = (x: number) => () => ({ x, z: 0 });
/** To and fro between two spots so many metres apart, a second each way. */
const toAndFro = (x: number, metres: number) => (seconds: number) => ({ x: x + metres * Math.abs((seconds % 2) - 1), z: 0 });
const walkingOn = (seconds: number) => ({ x: 1 + seconds, z: 0 });

describe("the patience of whoever is held up on their way", () => {
  it("ends soon where nobody near gets on, also for one who only goes to and fro on the spot, and never for whoever gets on", () => {
    expect(firstEnd({ a: standing(0), far: walkingOn })?.id).toBe("a");
    expect(firstEnd({ a: standing(0) })?.after).toBeLessThan(3);
    expect(firstEnd({ a: toAndFro(0, 0.6) })?.after).toBeLessThan(3);
    expect(firstEnd({ on: walkingOn })).toBeNull();
  });

  it("lasts while somebody near still gets on, but not for good, as those may only be making room again and again", () => {
    const end = firstEnd({ a: standing(0), busy: toAndFro(1, 1.5) });
    expect(end?.after).toBeGreaterThan(10);
    expect(end?.after).toBeLessThan(30);
  });

  it("isn't used up by whoever waits their turn behind those who get on", () => {
    const behindSomebody: Waits = (fighter, getOn) => fighter.id === "a" && getOn.some(({ id }) => id !== "a");
    expect(firstEnd({ a: standing(0), on: walkingOn }, behindSomebody)).toBeNull();
  });

  it("ends for two who each wait as the other seems to get on, though both only make room for each other", () => {
    const forEachOther: Waits = (fighter, getOn) => getOn.some(({ id }) => id !== fighter.id);
    expect(firstEnd({ a: toAndFro(0, 0.3), b: toAndFro(1, 0.3) }, forEachOther)?.after).toBeLessThan(6);
  });
});
