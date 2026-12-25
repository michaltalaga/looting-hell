import { describe, expect, it } from "vitest";
import type { EndByHandModel } from "../../../src/application/debug/endByHand";
import type { TacticalViewModel } from "../../../src/application/battle/tactics/tacticalModel";
import { previewMuster } from "../../../src/application/queries";
import { composeTactics } from "../../../src/composition/composeTactics";
import { isStanding } from "../../../src/domain/battle/battleState";
import type { BattleReport } from "../../../src/domain/contracts/battleReport";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { context, mustered, run } from "../support/fixtures";

const PLAYER = "south";
const ctx = context();
const campaign = mustered(ctx);
const { roster } = previewMuster(ctx, campaign);
const [leader, second, third] = roster.fighters.map(({ id }) => id) as [string, string, string];

/** A battle just opened, whose player may end it as they like unless told otherwise. */
function open({ allowed = true } = {}) {
  const shown: TacticalViewModel[] = [];
  const reports: BattleReport[] = [];
  const { battle } = composeTactics({ roster, view: { show: (model) => shown.push(model) }, random: new SeededRandom(5), finish: (report) => reports.push(report), injuries: allowed ? ctx.ruleset.injuries : null });
  battle.start();
  const model = (): EndByHandModel => shown.at(-1)?.endByHand ?? expect.fail("The battle can't be ended by hand");
  const pick = (fighterId: string, fateId: string) => battle.handle({ type: "pickFate", fighterId, fateId });
  const fateOf = (fighterId: string) => model().fates.find((fate) => fate.fighterId === fighterId) ?? expect.fail("No such fighter");
  const lit = (fighterId: string) => fateOf(fighterId).choices.filter(({ isOn }) => isOn).map(({ label }) => label);
  const fightOn = () => {
    battle.handle({ type: "placeRest" });
    battle.handle({ type: "startBattle" });
  };
  /** Strikes a fighter down, as a blow would. */
  const fell = (id: string) => {
    const session = battle["deps"].session;
    const { state } = session;
    session["current"] = { ...state, battle: { ...state.battle, fighters: state.battle.fighters.map((fighter) => (fighter.id === id ? { ...fighter, activity: "down", woundsLeft: 0 } : fighter)) } };
    battle.handle({ type: "chooseFighter", fighterId: id });
  };
  const reported = () => {
    battle.handle({ type: "endByHand" });
    battle.handle({ type: "leave" });
    return reports[0] ?? expect.fail("The battle isn't over");
  };
  return { battle, last: () => shown.at(-1) as TacticalViewModel, model, pick, fateOf, lit, fightOn, fell, reported };
}

const takenOut = (report: BattleReport) => Object.fromEntries(report.fighters.flatMap((result) => (result.takenOut ? [[result.fighterId, result.takenOut.injuryId ?? "rolled"]] : [])));

describe("a battle ended by hand", () => {
  it("is offered only to a player who may, and not once the battle is over", () => {
    const player = open({ allowed: false });
    expect(player.last().endByHand).toBeNull();
    player.battle.handle({ type: "pickOutcome", won: true });
    player.battle.handle({ type: "endByHand" });
    expect(player.battle.state.phase).toBe("deployment");
    const maker = open();
    expect(maker.model().fates.map(({ fighterId }) => fighterId)).toEqual(roster.fighters.map(({ id }) => id));
    maker.battle.handle({ type: "endByHand" });
    expect(maker.last().endByHand).toBeNull();
    expect(maker.last().banner?.won).toBe(true);
  });

  it("offers every injury there is, standing, and leaving it to the dice, and lights what is picked", () => {
    const { fateOf, lit, pick } = open();
    expect(fateOf(leader).choices).toHaveLength(ctx.ruleset.injuries.length + 2);
    expect(lit(leader)).toEqual([fateOf(leader).fate]);
    const standing = fateOf(leader).fate;
    pick(leader, "dead");
    expect(lit(leader)).toEqual(["Dead"]);
    expect(fateOf(second).fate).toBe(standing);
    pick(leader, "in-love");
    expect(lit(leader)).toEqual(["Dead"]);
  });

  it("is won with the enemy all down, before anybody was even set down, each of one's own as picked", () => {
    const { battle, pick, reported } = open();
    pick(leader, "dead");
    pick(second, "lost-eye");
    pick(third, "rolled");
    const report = reported();
    expect(report.winnerWarbandId).toBe(roster.warbandId);
    expect(takenOut(report)).toEqual({ [leader]: "dead", [second]: "lost-eye", [third]: "rolled" });
    expect(battle.state.battle.fighters.filter((fighter) => fighter.sideId !== PLAYER).some(isStanding)).toBe(false);
  });

  it("is lost by leaving the field to an enemy who stands, unless everybody falls", () => {
    const left = open();
    left.fightOn();
    left.battle.handle({ type: "pickOutcome", won: false });
    expect(left.model().outcomes.map(({ isOn }) => isOn)).toEqual([false, true]);
    left.pick(second, "battered");
    const report = left.reported();
    expect(report.winnerWarbandId).toBe("rival");
    expect(takenOut(report)).toEqual({ [second]: "battered" });
    expect(left.battle.state.retreated).toBe(PLAYER);
    expect(left.battle.state.battle.fighters.filter((fighter) => fighter.sideId !== PLAYER).every(isStanding)).toBe(true);

    const wiped = open();
    wiped.battle.handle({ type: "pickOutcome", won: false });
    for (const { id } of roster.fighters) wiped.pick(id, "full-recovery");
    expect(Object.keys(takenOut(wiped.reported()))).toHaveLength(roster.fighters.length);
    expect(wiped.battle.state.retreated).toBeNull();
  });

  it("lets nobody already down stand up again: the dice tell of them, unless something is picked", () => {
    const { fell, fateOf, fightOn, pick, reported } = open();
    fightOn();
    const possible = fateOf(leader).choices.length;
    pick(leader, "stands");
    fell(leader);
    fell(second);
    expect(fateOf(leader).choices).toHaveLength(possible - 1);
    pick(second, "deep-wounds");
    expect(takenOut(reported())).toEqual({ [leader]: "rolled", [second]: "deep-wounds" });
  });

  it("comes to the fates picked in the campaign", () => {
    const { pick, reported } = open();
    const fates = { [leader]: "dead", [second]: "cracked-skull", [third]: "full-recovery" };
    for (const [id, fate] of Object.entries(fates)) pick(id, fate);
    const after = run(campaign, { type: "recordBattle", report: reported() }, ctx);
    const record = after.lastAftermath?.fighters ?? [];
    expect(record.map(({ fighterId, injuryId }) => [fighterId, injuryId])).toEqual(roster.fighters.map(({ id }) => [id, fates[id] ?? null]));
    expect(after.warband.fighters.some(({ id }) => id === leader)).toBe(false);
    expect(after.lastAftermath?.outcome).toBe("won");
  });
});
