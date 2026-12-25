import { describe, expect, it } from "vitest";
import { setUpTactics } from "../../../../src/application/battle/tactics/setUpTactics";
import type { TacticalBattle } from "../../../../src/application/battle/tactics/tacticalBattle";
import type { TacticalViewModel } from "../../../../src/application/battle/tactics/tacticalModel";
import { describeTacticalRefusal, tacticalModel } from "../../../../src/application/battle/tactics/tacticalModel";
import { tacticalReport } from "../../../../src/application/battle/tactics/tacticalReport";
import { previewMuster } from "../../../../src/application/queries";
import { composeTactics } from "../../../../src/composition/composeTactics";
import type { BattleFighter } from "../../../../src/domain/battle/battleState";
import { isStanding } from "../../../../src/domain/battle/battleState";
import type { GridSpace } from "../../../../src/domain/battle/ports/gridSpace";
import type { Point } from "../../../../src/domain/battle/point";
import type { TacticalRefusal } from "../../../../src/domain/battle/tacticalRefusal";
import type { BattleReadyRoster, RosterFighter } from "../../../../src/domain/contracts/battleReadyRoster";
import type { BattleReport } from "../../../../src/domain/contracts/battleReport";
import type { Theme } from "../../../../src/domain/model/theme";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { HexSpace } from "../../../../src/rules/battle/hexSpace";
import { EDGE_AND_FAR_HALF } from "../../../../src/rules/battle/tactics/edgeAndFarHalf";
import { StandardTacticalRules } from "../../../../src/rules/battle/tactics/standardTacticalRules";
import { LOOTING_HELL } from "../../../../src/themes/lootingHell/lootingHellTheme";
import { battleOf, boardOf, fighterOf, tacticalOf, weaponOf } from "../../support/battleFixtures";
import { context, mustered } from "../../support/fixtures";

/** Long enough for any walk or strike to play out, in seconds. */
const PLAYED_OUT = 30;
const FRAME = 0.1;
/** A frame as slow as a screen drawn on the CPU makes, in seconds. */
const SLOW_FRAME = 3;

class RecordingView {
  shown: TacticalViewModel[] = [];
  get last(): TacticalViewModel {
    const model = this.shown.at(-1);
    if (!model) throw new Error("nothing shown yet");
    return model;
  }
  show(model: TacticalViewModel): void {
    this.shown.push(model);
  }
}

function roster(): BattleReadyRoster {
  const ctx = context();
  return previewMuster(ctx, mustered(ctx)).roster;
}

function open(seed = 5, theme: Theme = LOOTING_HELL) {
  const view = new RecordingView();
  const reports: BattleReport[] = [];
  const sent = roster();
  const tactics = composeTactics({ roster: sent, view, random: new SeededRandom(seed), finish: (report) => reports.push(report), theme });
  const stop = tactics.battle.start();
  return { ...tactics, view, reports, roster: sent, stop };
}

/** Lets frames pass until nobody moves and the computer is done, or the time runs out. */
function settle(battle: TacticalBattle, seconds = PLAYED_OUT): void {
  for (let passed = 0; passed < seconds; passed += FRAME) {
    battle.frame(FRAME);
    if (battle.state.phase !== "fighting" || (battle.state.sideToAct === "south" && !battle.state.battle.fighters.some((one) => one.route.length > 0 || one.blow))) return;
  }
}

const mine = (battle: TacticalBattle) => battle.state.battle.fighters.filter((one) => one.sideId === "south");
const freeZone = (battle: TacticalBattle) => battle.highlights.zone;

function deployAll(battle: TacticalBattle): void {
  battle.handle({ type: "placeRest" });
  battle.handle({ type: "startBattle" });
}

describe("a turn-based battle from the muster", () => {
  it("waits for the player to set the sent roster down in a lit zone, hiding the enemy meanwhile", () => {
    const { battle, view, roster: sent } = open();
    expect(battle.state.phase).toBe("deployment");
    expect(view.last.heading).toBe("Deployment");
    expect(view.last.fighters.map((card) => card.id)).toEqual(sent.fighters.map((fighter) => fighter.id));
    expect(view.last.fighters.every((card) => card.standing === "toPlace")).toBe(true);
    expect(view.last.fighters[0]?.chosen).toBe(true);
    expect(freeZone(battle).length).toBeGreaterThanOrEqual(sent.fighters.length);
    expect(battle.state.battle.fighters.filter((one) => one.sideId === "north")).toHaveLength(sent.fighters.length);
    expect(battle.shown.fighters).toHaveLength(0);
    expect(view.last.actions.find((action) => action.label === "Start the battle")?.enabled).toBe(false);
  });

  it("sets the chosen fighter down where the player clicks in the zone, then chooses the next", () => {
    const { battle, view, roster: sent } = open();
    const [first, second] = sent.fighters as [RosterFighter, RosterFighter];
    const spot = freeZone(battle)[0] as Point;
    battle.handle({ type: "pointAtCell", at: spot });
    expect(mine(battle).map((one) => one.id)).toEqual([first.id]);
    expect(battle.selection.has(second.id)).toBe(true);
    expect(freeZone(battle).some((cell) => cell.x === spot.x && cell.z === spot.z)).toBe(false);
    battle.handle({ type: "pointAtCell", at: { x: battle.state.battle.board.width / 2, z: battle.state.battle.board.depth - 1 } });
    expect(view.last.notice).toBe("Set your fighters down in the lit hexes.");
    // A fighter set down is picked up again by clicking it, and set down elsewhere.
    battle.handle({ type: "pointAtCell", at: spot });
    expect(battle.selection.has(first.id)).toBe(true);
    const elsewhere = freeZone(battle)[0] as Point;
    battle.handle({ type: "pointAtCell", at: elsewhere });
    expect(mine(battle).find((one) => one.id === first.id)?.at).toEqual(elsewhere);
    // Choosing the fighter chosen lets it go.
    battle.handle({ type: "chooseFighter", fighterId: second.id });
    expect(battle.selection.size).toBe(0);
    battle.handle({ type: "pointAtCell", at: freeZone(battle)[0] as Point });
    expect(mine(battle)).toHaveLength(1);
  });

  it("sets the rest down along the board's edge, from the middle of the zone", () => {
    const { battle, roster: sent } = open();
    const across = freeZone(battle).map((cell) => cell.x);
    const middle = (Math.min(...across) + Math.max(...across)) / 2;
    const edge = Math.min(...freeZone(battle).map((cell) => cell.z));
    battle.handle({ type: "placeRest" });
    const placed = mine(battle).filter((one) => one.at.z === edge).map((one) => one.at.x);
    expect(mine(battle)).toHaveLength(sent.fighters.length);
    const stillFree = freeZone(battle).filter((cell) => cell.z === edge).map((cell) => Math.abs(cell.x - middle));
    expect(Math.max(...placed.map((x) => Math.abs(x - middle)))).toBeLessThanOrEqual(Math.min(Infinity, ...stillFree));
  });

  it("starts once everyone stands, the player first; their fighter walks where they click, lit hexes showing where it may", () => {
    const { battle, view } = open();
    deployAll(battle);
    expect(battle.state.phase).toBe("fighting");
    expect(view.last.heading).toBe("Round 1");
    expect(view.last.turn).toBe("Your turn");
    const [walker] = mine(battle) as [BattleFighter];
    expect(battle.highlights.walks).toHaveLength(0);
    battle.handle({ type: "chooseFighter", fighterId: walker.id });
    expect(view.last.fighters.find((card) => card.id === walker.id)?.status).toBe("4 steps left");
    const walks = battle.highlights.walks;
    expect(walks.length).toBeGreaterThan(0);
    expect(battle.highlights.acting).toEqual(walker.at);
    const to = walks.at(-1) as Point;
    battle.handle({ type: "pointAtCell", at: to });
    expect(battle.highlights.walks).toHaveLength(0);
    expect(view.last.turn).not.toBe("Your turn");
    settle(battle, 5);
    expect(mine(battle).find((one) => one.id === walker.id)?.at).toEqual(to);
  });

  it("shows the ground only while the player looks it over: what is closed, and what is free of anyone they see", () => {
    const { battle, space } = open();
    deployAll(battle);
    const isIn = (cells: readonly Point[], at: Point) => cells.some((cell) => space.sameCell(cell, at));
    expect([battle.highlights.open, battle.highlights.closed]).toEqual([[], []]);
    battle.lookOverGround(true);
    const { open: free, closed } = battle.highlights;
    expect(closed).toEqual(space.closed);
    expect(closed.length).toBeGreaterThan(0);
    for (const fighter of mine(battle)) expect(isIn(free, fighter.at)).toBe(false);
    // An enemy out of sight isn't given away by a gap in the free ground.
    const hidden = battle.state.battle.fighters.filter((one) => !battle.shown.fighters.some((seen) => seen.id === one.id));
    expect(hidden.length).toBeGreaterThan(0);
    for (const enemy of hidden) expect(isIn(free, enemy.at)).toBe(true);
    expect(free).toHaveLength(space.cells.length - battle.shown.fighters.length);
    battle.lookOverGround(false);
    expect([battle.highlights.open, battle.highlights.closed]).toEqual([[], []]);
  });

  it("hands the turn to the computer, which acts and hands it back", () => {
    const { battle, view } = open();
    deployAll(battle);
    const [first] = mine(battle) as [BattleFighter];
    battle.handle({ type: "chooseFighter", fighterId: first.id });
    battle.handle({ type: "endActivation" });
    expect(battle.state.sideToAct).toBe("north");
    expect(view.last.yourTurn).toBe(false);
    expect(view.last.hint).toContain("enemy");
    settle(battle);
    expect(battle.state.sideToAct).toBe("south");
    expect(battle.state.spent.some((id) => id.startsWith("rival"))).toBe(true);
    expect(view.last.turn).toBe("Your turn");
  });

  it("keeps the computer's pace in time, not in frames: one slow frame lets it make several moves", () => {
    const { battle } = open();
    deployAll(battle);
    const [first] = mine(battle) as [BattleFighter];
    battle.handle({ type: "chooseFighter", fighterId: first.id });
    battle.handle({ type: "endActivation" });
    battle.frame(SLOW_FRAME);
    const rivals = battle.state.battle.fighters.filter((one) => one.sideId === "north");
    expect(battle.state.activation !== null && battle.state.activation.walked > 0 || rivals.some((one) => one.route.length > 0) || battle.state.spent.some((id) => id.startsWith("rival"))).toBe(true);
  });

  it("shows the player's turn once the computer's strike has played out, even when one slow frame plays all of it out", () => {
    const { battle, view } = open();
    deployAll(battle);
    const [first, second] = mine(battle) as [BattleFighter, BattleFighter];
    const space = battle["deps"].session.context.space as GridSpace;
    const enemy = battle.state.battle.fighters.find((one) => one.sideId === "north") as BattleFighter;
    // Put an enemy right next to one of the player's fighters, so the computer acts with it and strikes at once.
    const next = space.neighbours(first.at).find((cell) => !battle.state.battle.fighters.some((one) => space.sameCell(one.at, cell))) as Point;
    const session = battle["deps"].session;
    session["current"] = { ...session.state, battle: { ...session.state.battle, fighters: session.state.battle.fighters.map((one) => (one.id === enemy.id ? { ...one, at: next } : one)) } };
    battle.handle({ type: "chooseFighter", fighterId: second.id });
    battle.handle({ type: "endActivation" });
    battle.frame(SLOW_FRAME);
    expect(battle.shown.fighters.find((one) => one.id === enemy.id)?.activity).toBe("striking");
    expect(battle.lastStrike).toBeNull();
    expect(view.last.turn).toBe("Watch them move");
    battle.frame(SLOW_FRAME);
    expect(battle.lastStrike?.attackerId).toBe(enemy.id);
    expect(session.busy).toBe(false);
    expect(battle.state.sideToAct).toBe("south");
    expect(view.last.turn).toBe("Your turn");
  });

  it("tells the player why a click can't be done", () => {
    const { battle, view } = open();
    deployAll(battle);
    const [first, second] = mine(battle) as [BattleFighter, BattleFighter];
    battle.handle({ type: "chooseFighter", fighterId: first.id });
    battle.handle({ type: "pointAtCell", at: { x: first.at.x, z: battle.state.battle.board.depth - 1 } });
    expect(view.last.notice).toBe("That is out of reach.");
    battle.handle({ type: "pointAtCell", at: battle.highlights.walks[0] as Point });
    settle(battle, 5);
    battle.handle({ type: "pointAtFighter", fighterId: second.id });
    expect(view.last.notice).toBe("Another fighter is acting: end its activation first.");
  });

  it("strikes an enemy in sight next to the fighter acting, when clicked or its hex is", () => {
    const { battle, view } = open();
    deployAll(battle);
    const [first] = mine(battle) as [BattleFighter];
    const space = battle["deps"].session.context.space as GridSpace;
    const enemy = battle.state.battle.fighters.find((one) => one.sideId === "north") as BattleFighter;
    // Put an enemy right next to the player's fighter.
    const next = space.neighbours(first.at).find((cell) => !battle.state.battle.fighters.some((one) => space.sameCell(one.at, cell))) as Point;
    const session = battle["deps"].session;
    session["current"] = { ...session.state, battle: { ...session.state.battle, fighters: session.state.battle.fighters.map((one) => (one.id === enemy.id ? { ...one, at: next } : one)) } };
    battle.handle({ type: "chooseFighter", fighterId: first.id });
    expect(battle.highlights.targets).toEqual([next]);
    // The tag over the enemy offers the strike of the fighter's best weapon, with its chance to hit.
    const [aim] = battle.highlights.aims;
    expect(aim?.fighterId).toBe(enemy.id);
    expect(battle.state.arms[first.id]?.map((weapon) => weapon.id)).toContain(aim?.odds.weapon.id);
    expect(aim?.odds.hitChance).toBeGreaterThan(0);
    expect(view.last.strikeLine).toBeNull();
    battle.handle({ type: "pointAtCell", at: next });
    expect(battle.highlights.targets).toHaveLength(0);
    expect(battle.highlights.aims).toHaveLength(0);
    // What the strike did is told once its blow lands.
    expect(view.last.strikeLine).toBeNull();
    settle(battle, 1);
    expect(battle.state.spent).toContain(first.id);
    expect(battle.lastStrike?.weaponName).toBe(aim?.odds.weapon.name);
    expect(view.last.strikeLine).toContain(aim?.odds.weapon.name);
  });

  it("ends when the player retreats, and hands the camp a report once they leave the field", () => {
    const { battle, view, reports, roster: sent } = open();
    battle.handle({ type: "leave" });
    expect(reports).toHaveLength(0);
    deployAll(battle);
    battle.handle({ type: "retreat" });
    expect(battle.state.phase).toBe("over");
    expect(view.last.banner?.title).toBe("Defeat");
    expect(view.last.banner?.detail).toBe("You left the field.");
    expect(view.last.retreat).toBeNull();
    battle.handle({ type: "leave" });
    battle.handle({ type: "leave" });
    expect(reports).toHaveLength(1);
    const report = reports[0] as BattleReport;
    expect(report.winnerWarbandId).toBe("rival");
    expect(report.fighters.map((result) => result.fighterId)).toEqual(sent.fighters.map((fighter) => fighter.id));
    expect(report.fighters.every((result) => result.takenOut === null)).toBe(true);
  });

  it("speeds through moves the player can't see", () => {
    const { battle } = open();
    deployAll(battle);
    const session = battle["deps"].session;
    const hidden = battle.state.battle.fighters.find((one) => one.sideId === "north" && !battle.shown.fighters.includes(one)) as BattleFighter;
    session["current"] = { ...session.state, battle: battleOf(session.state.battle.fighters.map((one) => (one.id === hidden.id ? { ...one, route: [{ x: one.at.x + 1, z: one.at.z }], activity: "walking" as const } : one)), { board: session.state.battle.board, sides: session.state.battle.sides }) };
    battle.frame(FRAME);
    expect(session.busy).toBe(false);
  });

  it("draws the rival from another warband type, and from the same one when the theme has no other", () => {
    const { battle } = open();
    expect(battle.state.battle.sides[1]?.warbandTypeId).not.toBe(battle.state.battle.sides[0]?.warbandTypeId);
    const lone = { ...LOOTING_HELL, warbandTypes: LOOTING_HELL.warbandTypes.filter((type) => type.id === roster().warbandTypeId) };
    const same = open(5, lone).battle;
    expect(same.state.battle.sides[1]?.warbandTypeId).toBe(same.state.battle.sides[0]?.warbandTypeId);
    const fighter = same.state.battle.fighters[0] as BattleFighter;
    expect(same.kindOf(fighter)).not.toBeNull();
    expect(same.kindOf({ ...fighter, recruitId: "nobody" })).toBeNull();
    expect(same.sideIndex("north")).toBe(1);
  });
});

describe("the report of a turn-based battle", () => {
  const sent = roster();
  const [a, b] = sent.fighters as [RosterFighter, RosterFighter];
  const facts = { id: "r1", roster: sent, sideId: "south", opponent: { warbandId: "rival", name: "The rival", rating: 50 }, opponentSideId: "north", currencyId: "coin", currencyPerTakedown: 10 };
  const ended = (winner: string | null, more = {}) => tacticalOf([fighterOf(a.id, "south", { activity: "down" }), fighterOf(b.id, "south"), fighterOf("rival-1", "north", { activity: "down" })], { phase: "over", round: 3, takedowns: { [b.id]: 2 }, battle: battleOf([fighterOf(a.id, "south", { activity: "down" }), fighterOf(b.id, "south"), fighterOf("rival-1", "north", { activity: "down" })], { winner }), ...more });

  it("says who won, who fell to whom, who felled how many, and the loot carried off for them", () => {
    const report = tacticalReport(ended("south"), facts);
    expect(report.winnerWarbandId).toBe(sent.warbandId);
    expect(report.rounds).toBe(3);
    expect(report.participants.map((one) => one.warbandId)).toEqual([sent.warbandId, "rival"]);
    expect(report.participants[1]?.fighterIds).toEqual(["rival-1"]);
    expect(report.fighters.find((result) => result.fighterId === a.id)?.takenOut).toEqual({ by: "The rival" });
    expect(report.fighters.find((result) => result.fighterId === b.id)?.takenOut).toBeNull();
    expect(report.actions).toEqual([{ warbandId: sent.warbandId, fighterId: b.id, kind: "takedown", count: 2 }]);
    expect(report.loot).toEqual([{ warbandId: sent.warbandId, items: [{ lootId: "coin", amount: 20 }] }]);
  });

  it("names the opponent the winner when it won, nobody on a draw, and carries no loot without a currency", () => {
    expect(tacticalReport(ended("north"), facts).winnerWarbandId).toBe("rival");
    expect(tacticalReport(ended(null), facts).winnerWarbandId).toBeNull();
    expect(tacticalReport(ended("south"), { ...facts, currencyId: null }).loot[0]?.items).toEqual([]);
  });
});

describe("setting a turn-based battle up", () => {
  const board = boardOf();
  const space = new HexSpace(board);
  const side = (id: string) => ({ id, name: id, warbandTypeId: "mob" });
  const band = (prefix: string, count: number) => Array.from({ length: count }, (_, index) => ({ id: `${prefix}${index}`, name: `${prefix}${index}`, recruitId: "rioter", stats: { move: 4, wounds: 2 }, weapons: [weaponOf(`${prefix}-club`, 1, 2, 3, 1, 3)] }));

  it("keeps fighters set down by hand in the reserve, and puts the rest on distinct hexes of their zone", () => {
    const state = setUpTactics({ board, space, plan: EDGE_AND_FAR_HALF, tactics: new StandardTacticalRules(), random: new SeededRandom(2), sides: [{ side: side("south"), fighters: band("a", 3), placement: "byHand" }, { side: side("north"), fighters: band("x", 5), placement: "atRandom" }] });
    expect(state.reserve.map((one) => one.id)).toEqual(["a0", "a1", "a2"]);
    const placed = state.battle.fighters;
    expect(placed).toHaveLength(5);
    expect(new Set(placed.map((one) => `${one.at.x},${one.at.z}`)).size).toBe(5);
    for (const one of placed) expect(state.zones[1]?.cells).toContainEqual(one.at);
    expect(placed.every((one) => one.wounds === 2 && isStanding(one))).toBe(true);
    expect(state.arms["a1"]?.map((weapon) => weapon.id)).toEqual(["a-club"]);
    expect(state.arms["x4"]?.map((weapon) => weapon.id)).toEqual(["x-club"]);
  });

  it("leaves out fighters its zone has no room for", () => {
    const tight = { ...EDGE_AND_FAR_HALF, zone: () => [space.cells[0] as Point] };
    const state = setUpTactics({ board, space, plan: tight, tactics: new StandardTacticalRules(), random: new SeededRandom(2), sides: [{ side: side("north"), fighters: band("x", 3), placement: "atRandom" }] });
    expect(state.battle.fighters).toHaveLength(1);
  });
});

describe("the turn-based battle's words", () => {
  it("has a sentence for every refusal", () => {
    const refusals: TacticalRefusal[] = [
      { code: "wrongPhase" },
      { code: "notYourTurn" },
      { code: "stillMoving" },
      { code: "outOfZone" },
      { code: "reserveLeft" },
      { code: "alreadyActed", fighterId: "a" },
      { code: "anotherActing", fighterId: "a" },
      { code: "notActing", fighterId: "a" },
      { code: "tooFar" },
      { code: "alreadyStruck" },
      { code: "noRoom" },
    ];
    const sentences = refusals.map(describeTacticalRefusal);
    expect(new Set(sentences).size).toBe(refusals.length);
  });

  it("names the victor, and how many enemies are in sight", () => {
    const won = tacticalOf([fighterOf("a", "south")], { phase: "over", battle: battleOf([fighterOf("a", "south")], { winner: "south" }) });
    const snapshot = { state: won, sideId: "south", seen: new Set<string>(), chosen: null, busy: false, stepsLeft: 1, kinds: LOOTING_HELL.warbandTypes, notice: null, lastStrike: null };
    const model = tacticalModel(snapshot);
    expect(model.banner?.title).toBe("Victory");
    expect(model.banner?.won).toBe(true);
    expect(model.heading).toBe("The battle is over");
    expect(model.actions).toEqual([]);
    expect(model.fighters[0]?.standing).toBe("stood");
    expect(tacticalModel({ ...snapshot, state: { ...won, retreated: "south" } }).fighters[0]?.status).toBe("Left the field");
    const fighting = tacticalOf([fighterOf("a", "south"), fighterOf("x", "north")], { activation: { fighterId: "a", walked: 3, struck: false } });
    const seeing = tacticalModel({ ...snapshot, state: fighting, seen: new Set(["x"]) });
    expect(seeing.enemiesLabel).toBe("1 enemy in sight");
    expect(seeing.fighters[0]?.status).toBe("1 step left");
    expect(tacticalModel({ ...snapshot, state: fighting, busy: true }).turn).toBe("Watch them move");
    expect(tacticalModel({ ...snapshot, state: { ...fighting, sideToAct: "north" } }).turn).toBe("The enemy's turn");
    const placing = tacticalOf([fighterOf("a", "south")], { phase: "deployment" });
    expect(tacticalModel({ ...snapshot, state: placing }).hint).toBe("Choose a fighter, then click a lit hex.");
    expect(tacticalModel({ ...snapshot, state: placing }).actions[0]?.enabled).toBe(false);
  });

  it("lists each fighter's weapons, and says what the last strike did", () => {
    const state = tacticalOf([fighterOf("a", "south"), fighterOf("x", "north", { activity: "down", woundsLeft: 0 })], { arms: { a: [weaponOf("Cleaver", 1, 3, 4, 2, 4)] } });
    const snapshot = { state, sideId: "south", seen: new Set<string>(), chosen: null, busy: false, stepsLeft: 1, kinds: LOOTING_HELL.warbandTypes, notice: null, lastStrike: null };
    expect(tacticalModel(snapshot).fighters[0]?.weapons).toEqual(["Cleaver"]);
    expect(tacticalModel(snapshot).strikeLine).toBeNull();
    const strike = { type: "strikeRolled" as const, attackerId: "a", defenderId: "x", weaponName: "Cleaver", attacks: 3, hits: 2, criticals: 1, wounds: 6 };
    const line = tacticalModel({ ...snapshot, lastStrike: strike }).strikeLine ?? "";
    expect(line).toContain("Cleaver");
    expect(line).toContain("2 of 3");
    expect(line).toContain("1 critical");
    expect(line).toContain("x falls");
    const missed = tacticalModel({ ...snapshot, lastStrike: { ...strike, defenderId: "a", hits: 0, criticals: 0, wounds: 0 } }).strikeLine ?? "";
    expect(missed).toContain("miss");
    expect(missed).not.toContain("falls");
  });
});
