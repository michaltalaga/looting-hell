import { describe, expect, it } from "vitest";
import { movesOf } from "../../../../../../src/presentation/camp/onFoot/carrying/moves";
import { movesHome } from "../../../../../../src/presentation/camp/onFoot/home/movesHome";
import { LADEN, STROLL } from "../../../../../../src/presentation/camp/onFoot/rooms";
import type { CampFigure } from "../../../../../../src/presentation/camp/road/campLook";

const figureOf = ({ recruitId }: { readonly recruitId?: string }) => (recruitId === "unseen" ? null : ({ body: `${recruitId}.glb`, campClips: recruitId === "hound" ? null : "clips.glb", worn: [] } as unknown as CampFigure));
const card = (fighterId: string, about: { readonly recruitId?: string; readonly dead?: boolean; readonly recovering?: boolean } = {}) => ({ fighterId, recruitId: "rioter", lastingInjuries: [], dead: false, recovering: false, ...about });
type Outcome = Parameters<typeof movesHome>[1];
const clips = (outcome: Outcome) => movesHome({ figureOf: figureOf as never }, outcome).flatMap((asked) => [...asked.clips.keys()].map((clip) => ({ clip, body: asked.model })));
const names = (outcome: Outcome) => new Set(clips(outcome).map(({ clip }) => clip));

describe("the moves of the way home that are worked out ahead", () => {
  it("are those of walking for everybody on their feet, before any others", () => {
    const outcome = { cards: [card("a"), card("b", { recruitId: "brute" }), card("c", { recruitId: "looter", recovering: true })], brought: "Brought home: a painting" };
    const asked = clips(outcome);
    expect(new Set(asked.map(({ body }) => body))).toEqual(new Set(["rioter.glb", "brute.glb"]));
    const [lastWalk, firstOther] = [asked.findLastIndex(({ clip }) => clip === STROLL.walk), asked.findIndex(({ clip }) => clip === LADEN.walk)];
    expect(lastWalk).toBeGreaterThan(0);
    expect(firstOther).toBeGreaterThan(lastWalk);
  });

  it("are those of bringing loot, mourning and carrying only where there is any of it", () => {
    const [front, laden] = [movesOf("front").walking, LADEN.walk];
    const plain = names({ cards: [card("a"), card("b")], brought: null });
    expect([plain.has(front), plain.has(laden)]).toEqual([false, false]);
    expect(names({ cards: [card("a")], brought: "a chalice" }).has(laden)).toBe(true);
    const mourning = names({ cards: [card("a"), card("b"), card("d", { dead: true })], brought: null });
    expect([mourning.has(front), mourning.has("pray"), mourning.has(laden)]).toEqual([true, true, false]);
  });

  it("are left out for whoever can't do them, or isn't drawn at all", () => {
    expect(names({ cards: [card("a", { recruitId: "hound" })], brought: "a chalice" }).has(LADEN.walk)).toBe(false);
    expect(clips({ cards: [card("a", { recruitId: "unseen" })], brought: null })).toEqual([]);
  });
});
