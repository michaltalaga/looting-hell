import { describe, expect, it } from "vitest";
import { movesOf } from "../../../../../../src/presentation/camp/onFoot/carrying/moves";
import { DECLARING_MOVES } from "../../../../../../src/presentation/camp/onFoot/home/gate/declaring";
import { movesHome } from "../../../../../../src/presentation/camp/onFoot/home/movesHome";
import { LADEN, STROLL } from "../../../../../../src/presentation/camp/onFoot/rooms";
import type { CampFigure } from "../../../../../../src/presentation/camp/road/campLook";

const figureOf = ({ recruitId }: { readonly recruitId?: string }) => (recruitId === "unseen" ? null : ({ body: `${recruitId}.glb`, campClips: recruitId === "hound" ? null : "clips.glb", worn: [] } as unknown as CampFigure));
const card = (fighterId: string, about: { readonly recruitId?: string; readonly dead?: boolean; readonly recovering?: boolean } = {}) => ({ fighterId, recruitId: "rioter", lastingInjuries: [], dead: false, recovering: false, ...about });
/** By the road sits somebody who inspects, once they have come to stay. */
const LOOK = {
  figureOf: (likeness: { readonly recruitId?: string; readonly villagerId?: string }) => figureOf({ recruitId: likeness.villagerId ?? likeness.recruitId }),
  gathering: { scenery: [], villagers: [] },
  roadside: [{ model: "desk", during: "customs-desk", keepers: [{ villager: "officer" }] }],
  cemeteryLife: { gate: [], graveside: [] },
  lifeAt: () => null,
  villager: (id: string) => (id === "officer" ? { components: { inspects: { asks: "?", answered: "No", concludes: "!" } } } : null),
} as unknown as Parameters<typeof movesHome>[0];
type Outcome = Omit<Parameters<typeof movesHome>[1], "drolleries"> & { readonly drolleries?: readonly string[] };
const clips = (outcome: Outcome) => movesHome(LOOK, { drolleries: [], ...outcome }).flatMap((asked) => [...asked.clips.keys()].map((clip) => ({ clip, body: asked.model })));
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

  it("are those of having nothing to declare only where somebody asks, and there is anything", () => {
    const outcome = { cards: [card("a")], brought: "a chalice", drolleries: ["customs", "customs-desk"] };
    const [looksAway, answers, stamps] = [DECLARING_MOVES.looksAway[0]!, DECLARING_MOVES.answers[0]!, DECLARING_MOVES.stamps.at(-1)!];
    expect(clips(outcome).filter(({ clip }) => [looksAway, answers, stamps].includes(clip))).toEqual([{ clip: looksAway, body: "rioter.glb" }, { clip: answers, body: "rioter.glb" }, { clip: stamps, body: "officer.glb" }]);
    for (const other of [{ ...outcome, drolleries: ["customs-desk"] }, { ...outcome, brought: null }]) expect([names(other).has(looksAway), names(other).has(stamps)]).toEqual([false, false]);
  });

  it("are left out for whoever can't do them, or isn't drawn at all", () => {
    expect(names({ cards: [card("a", { recruitId: "hound" })], brought: "a chalice" }).has(LADEN.walk)).toBe(false);
    expect(clips({ cards: [card("a", { recruitId: "unseen" })], brought: null })).toEqual([]);
  });
});
