import { describe, expect, it } from "vitest";
import type { Errand } from "../../../../../src/presentation/camp/onFoot/going/goer";
import type { Stance } from "../../../../../src/presentation/camp/onFoot/performer";
import type { Standing } from "../../../../../src/presentation/camp/road/ground";
import { DeathList } from "../../../../../src/presentation/muster/measuring/deathList";
import type { Going, MusterGround } from "../../../../../src/presentation/muster/measuring/undertakersRound";
import { UndertakersRound } from "../../../../../src/presentation/muster/measuring/undertakersRound";

const HOME: Standing = { x: 5, z: 1, turn: 0 };
const HIM = "him";
/** Whoever goes stands in one line, a metre apart. */
const goes = (...ids: readonly number[]): readonly Going[] => ids.map((x) => ({ id: `fighter ${x}`, place: { x, z: 0, turn: 0 } }));
const STEP = 0.1;

/** The Undertaker at the end of the line, who is at once wherever he goes. `hasRoom`: whether there is any behind somebody. */
function atWork({ hasRoom = true }: { readonly hasRoom?: boolean } = {}) {
  let stands: Standing = HOME;
  const [walks, busy, heard]: [Standing[], Set<string>, string[]] = [[], new Set(), []];
  const goings: MusterGround["goings"] = {
    firstClear: (_id, [first]) => (hasRoom ? first! : null),
    giveBack: () => undefined,
    isInPlace: () => true,
    isOnTheMove: (id) => busy.has(id),
    isToBeSent: () => false,
    lend: () => undefined,
    send: (_id, errand) => {
      stands = errand as Errand;
      walks.push(stands);
    },
    stanceOf: () => ({ ...stands, pose: { clip: "measure-stand" } }) as Stance,
    waitAt: (_id, errand) => {
      stands = errand;
    },
  };
  const list = new DeathList();
  const round = new UndertakersRound(HIM, list, { goings, kept: () => [], crownOf: () => 1.7, hear: (moment) => heard.push(moment) });
  round.waitAt(HOME);
  return {
    round,
    walks,
    busy,
    heard,
    at: () => stands,
    page: () => list.entries.map(({ id, isCrossedOut }) => (isCrossedOut ? `not ${id}` : id)),
    pass: (seconds: number, going: readonly Going[]) => {
      for (let step = 0; step < Math.round(seconds / STEP); step += 1) round.pass(STEP, going);
    },
  };
}
/** Time enough to have measured two and written them down. */
const TWO_DONE = 20;

describe("The Undertaker's round", () => {
  it("takes him to whoever is nearest first, and home again once he has them all", () => {
    const { walks, at, page, pass } = atWork();
    pass(TWO_DONE, goes(0, 3));
    expect(page()).toEqual(["fighter 3", "fighter 0"]);
    expect(walks).toHaveLength(3);
    expect(at()).toMatchObject(HOME);
    pass(TWO_DONE, goes(0, 3));
    expect(walks).toHaveLength(3);
  });

  it("begins only once nobody who goes is on their way", () => {
    const { walks, busy, pass } = atWork();
    busy.add("fighter 1");
    pass(5, goes(1));
    expect(walks).toEqual([]);
    busy.clear();
    pass(1, goes(1));
    expect(walks).toHaveLength(1);
  });

  it("is over with somebody at once who stays after all before he knows how long they are, and strikes out whoever he has written down", () => {
    const { page, pass } = atWork();
    pass(1.5, goes(1));
    pass(TWO_DONE, goes());
    expect(page()).toEqual([]);
    pass(TWO_DONE, goes(1));
    expect(page()).toEqual(["fighter 1"]);
    pass(TWO_DONE, goes());
    expect(page()).toEqual(["not fighter 1"]);
  });

  it("has him measure by eye whoever he can't stand behind", () => {
    const { walks, heard, page, pass } = atWork({ hasRoom: false });
    pass(TWO_DONE, goes(1, 2));
    expect(walks).toEqual([]);
    expect(heard).not.toContain("stick");
    expect(page()).toHaveLength(2);
  });
});
