import { describe, expect, it } from "vitest";
import { hearing } from "../../../../src/application/battle/tactics/hearing";
import type { TacticalStep } from "../../../../src/application/battle/tactics/turns";
import { battleAfter } from "../../../../src/domain/battle/applyTacticalEvent";
import { findBattleFighter, isStanding } from "../../../../src/domain/battle/battleState";
import type { Point } from "../../../../src/domain/battle/point";
import type { TacticalState } from "../../../../src/domain/battle/tacticalState";
import { walkTowards } from "../../../../src/domain/battle/approach";
import { boardOf, SURE_HANDS } from "../../support/battleFixtures";
import type { FieldMore } from "../../support/battlefield";
import { field, NORTH, SOUTH, typesOf, walkIntoTheFight } from "../../support/battlefield";

/** Heard all over the boards of these tests, and hardly by those it strikes. */
const LOUD = 40;
const QUIET = 2;
/** Room for one of the band to get well away. */
const WIDE = boardOf({ width: 50 });
/** Further than those who keep watch notice anybody. */
const FAR_OFF = 8;

/** One of the band near a guard, whose back is turned if told so, while two others keep watch with their backs to both, far off: they walk a round there, or stay. */
function apart(noise: number, { facing = SOUTH, rounds = {}, rules = {} }: { readonly facing?: Point } & Pick<FieldMore, "rounds" | "rules"> = {}) {
  return field([["a", 15, 1]], [["x", 15, 8, facing], ["y", 3, 18, NORTH], ["z", 5, 18, NORTH]], { board: WIDE, watches: [["x"], ["y", "z"]], noise, rounds, rules });
}

/** The same once that guard has noticed them. */
function fightFarOff(noise: number) {
  const battle = apart(noise);
  walkIntoTheFight(battle, ["a"], battle.cell(15, 7));
  battle.until(() => !battle.session.busy);
  return battle;
}

type Battle = ReturnType<typeof apart>;

/** Plays on until this holds: the guard passes, and the one of the band strikes them whenever they can, else goes up to them. */
function fightUntil({ session, until, fighter }: Battle, holds: () => boolean): boolean {
  for (let turns = 0; turns < 60 && !holds() && session.state.phase === "fighting"; turns += 1) {
    const { sideToAct, unaware, spent, battle } = session.state;
    const next = battle.fighters.find((one) => one.sideId === sideToAct && isStanding(one) && !unaware.includes(one.id) && !spent.includes(one.id));
    if (!next) break;
    session.dispatch({ type: "activate", sideId: sideToAct, fighterId: next.id });
    if (next.id === "a" && !session.dispatch({ type: "strike", sideId: "south", fighterId: "a", targetId: "x" }).ok) {
      const nearer = walkTowards(battle, next, fighter("x").at, session.context.tactics.means(next, battle).steps, session.context);
      if (nearer) session.dispatch({ type: "walk", sideId: "south", fighterId: "a", to: nearer.to });
    }
    until(() => !session.busy);
    if (session.state.activation) session.dispatch({ type: "endActivation", sideId: sideToAct });
    until(() => !session.busy);
  }
  return holds();
}

const heardIn = ({ heard }: Battle) => heard.filter(({ type }) => type === "heard");

/** Three who keep watch each by themselves, from the nearest to the furthest, their backs to where somebody of the band strikes a gate, or rings a bell. */
function threeApart(keeping: readonly string[] = []) {
  const battle = field([["a", 15, 1]], [["near", 15, 13, NORTH], ["further", 3, 16, NORTH], ["furthest", 30, 18, NORTH]], { board: WIDE, watches: [["near"], ["further"], ["furthest"]], noise: LOUD, keeping });
  const { session, context } = battle;
  /** What comes of a noise made where the one of the band stands. */
  const noise = (type: "battered" | "called") => hearing(session.state, [type === "called" ? { type, fighterId: "a", weaponId: "Cleaver", trait: "ring" } : { type, fighterId: "a", weaponId: "Cleaver", harm: 1 }], context);
  return { ...battle, noise, whoGo: (step: TacticalStep | null) => (step?.events ?? []).flatMap((event) => (event.type === "heard" ? event.who : [])), faces: (step: TacticalStep | null, id: string) => findBattleFighter(step!.state.battle, id)!.facing.z < 0 };
}

describe("who goes to see what it was", () => {
  it("is the nearest group alone; the others stay, and look that way", () => {
    const { noise, whoGo, faces } = threeApart();
    const step = noise("battered");
    expect(whoGo(step)).toEqual(["near"]);
    expect(step!.state.alarms).toMatchObject([{ who: ["near"] }]);
    for (const id of ["further", "furthest"]) expect(faces(step, id)).toBe(true);
  });

  it("is nobody else while they are on their way, and the next ones once those know of the band", () => {
    const { session, noise, whoGo } = threeApart();
    session["current"] = noise("battered")!.state;
    expect(whoGo(noise("battered"))).toEqual([]);
    session["current"] = { ...session.state, alarms: [], unaware: ["further", "furthest"] };
    expect(whoGo(noise("battered"))).toEqual(["further"]);
  });

  it("is never one who keeps something there, who only looks up", () => {
    const { noise, whoGo, faces } = threeApart(["near", "furthest"]);
    const step = noise("battered");
    expect(whoGo(step)).toEqual(["further"]);
    expect(faces(step, "near")).toBe(true);
  });

  it("is everybody who doesn't where somebody calls for help", () => {
    const { noise, whoGo } = threeApart(["furthest"]);
    expect(whoGo(noise("called"))).toEqual(["near", "further"]);
  });
});

describe("the noise of a fight", () => {
  it("is heard by others who keep watch, all of a group at once, who go to see and join in once they notice somebody", () => {
    const battle = fightFarOff(LOUD);
    const { session, context, fighter, heard } = battle;
    const before = context.space.distance(fighter("z").at, fighter("a").at);
    expect(before).toBeGreaterThan(FAR_OFF);
    expect(fightUntil(battle, () => heardIn(battle).length > 0)).toBe(true);
    expect(heardIn(battle)).toEqual([{ type: "heard", by: "z", whom: "a", who: ["y", "z"], from: fighter("a").at }]);
    expect([...session.state.unaware].sort()).toEqual(["y", "z"]);
    expect(fightUntil(battle, () => typesOf(heard).includes("joinedFight"))).toBe(true);
    expect(session.state.unaware).toEqual([]);
    expect(session.state.alarms).toEqual([]);
    // What was heard from the same place again tells them nothing new.
    expect(heardIn(battle)).toHaveLength(1);
  });

  it("is told by the battle's course alone, with how far they have come", () => {
    const battle = fightFarOff(LOUD);
    const { session, fighter } = battle;
    const stoodAt = fighter("z").at;
    expect(fightUntil(battle, () => fighter("z").at !== stoodAt)).toBe(true);
    const placesIn = ({ battle: { fighters } }: TacticalState) => fighters.map(({ id, at }) => [id, at]);
    const told = battleAfter(session.steps, session.steps.length);
    expect(placesIn(told)).toEqual(placesIn(session.state));
    expect(told.alarms).toEqual(session.state.alarms);
  });

  it("reaches only as far as the weapon is loud", () => {
    const battle = fightFarOff(QUIET);
    fightUntil(battle, () => typesOf(battle.heard).filter((type) => type === "struck").length > 3);
    expect(typesOf(battle.heard)).toContain("struck");
    expect(heardIn(battle)).toEqual([]);
    expect(battle.session.state.unaware).toEqual(["y", "z"]);
  });

  it.each<[string, FieldMore["rounds"]]>([["their round", { y: [[3, 18], [9, 18]] }], ["where they stay", { y: [[4, 18]] }]])("draws them on once the fight is over, and finding nobody they go back to %s", (_, rounds) => {
    const battle = apart(LOUD, { facing: NORTH, rounds, rules: SURE_HANDS });
    const { session, until, cell, fighter, heard, context } = battle;
    // One blow from behind fells the guard.
    const { state } = session;
    session["current"] = { ...state, battle: { ...state.battle, fighters: state.battle.fighters.map((one) => (one.id === "x" ? { ...one, woundsLeft: 1 } : one)) } };
    session.dispatch({ type: "attack", sideId: "south", fighterIds: ["a"], targetId: "x" });
    expect(until(() => typesOf(heard).includes("fightEnded"))).toBe(true);
    const { from } = heardIn(battle)[0] as Extract<(typeof heard)[number], { type: "heard" }>;
    // The one of the band is gone from there by the time they come.
    session.dispatch({ type: "send", sideId: "south", fighterIds: ["a"], to: cell(48, 1) });
    expect(until(() => typesOf(heard).includes("foundNobody"))).toBe(true);
    expect(session.state.phase).toBe("walking");
    for (const id of ["y", "z"]) expect(context.space.distance(fighter(id).at, from)).toBeLessThanOrEqual(2);
    expect(session.state.alarms).toEqual([]);
    expect(until(() => ["y", "z"].every((id) => fighter(id).at.z > 15 && fighter(id).route.length === 0))).toBe(true);
  });
});
