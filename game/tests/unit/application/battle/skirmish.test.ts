import { describe, expect, it } from "vitest";
import type { BattleSessionEvent } from "../../../../src/application/battle/battleSession";
import { Skirmish } from "../../../../src/application/battle/skirmish";
import type { SkirmishContent } from "../../../../src/application/battle/skirmish";
import type { SkirmishViewModel } from "../../../../src/application/battle/skirmishModel";
import { describeBattleRefusal } from "../../../../src/application/battle/skirmishModel";
import { STEP_SECONDS } from "../../../../src/application/battle/fixedStep";
import { composeSkirmish } from "../../../../src/composition/composeSkirmish";
import type { Board } from "../../../../src/domain/battle/board";
import type { BattleRefusal } from "../../../../src/domain/battle/battleRefusal";
import { isStanding } from "../../../../src/domain/battle/battleState";
import { contains } from "../../../../src/domain/battle/point";
import type { WarbandType } from "../../../../src/domain/model/warband";
import { SimpleEventBus } from "../../../../src/infrastructure/events/simpleEventBus";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { FreeSpace } from "../../../../src/rules/battle/freeSpace";
import { RealTimeFlow } from "../../../../src/rules/battle/realTimeFlow";
import { SimpleAi } from "../../../../src/rules/battle/simpleAi";
import { StandardBattleRules } from "../../../../src/rules/battle/standardBattleRules";
import { chase } from "../../../../src/rules/battle/steps/chase";
import { declareWinner } from "../../../../src/rules/battle/steps/declareWinner";
import { landBlows } from "../../../../src/rules/battle/steps/landBlows";
import { strike } from "../../../../src/rules/battle/steps/strike";
import { walk } from "../../../../src/rules/battle/steps/walk";
import { STANDARD_STATS } from "../../../../src/rules/standard/stats";
import { LOOTING_HELL } from "../../../../src/themes/lootingHell/lootingHellTheme";
import { boardOf, propOf, terrainOf } from "../../support/battleFixtures";

const [MOB, COMPANY] = LOOTING_HELL.warbandTypes as [WarbandType, WarbandType];
/** Long enough for a battle of a few fighters to end. */
const WHOLE_BATTLE_SECONDS = 600;

/** A view that keeps what it was last shown. */
class RecordingView {
  shown: SkirmishViewModel[] = [];
  get last(): SkirmishViewModel {
    const model = this.shown.at(-1);
    if (!model) throw new Error("nothing shown yet");
    return model;
  }
  show(model: SkirmishViewModel): void {
    this.shown.push(model);
  }
}

function realSkirmish(seed = 3) {
  const view = new RecordingView();
  const skirmish = composeSkirmish({ view, random: new SeededRandom(seed), randomFor: (boardSeed) => new SeededRandom(boardSeed) });
  skirmish.start();
  return { skirmish, view };
}

/** A skirmish on a board of its own: by default one walled across, so nothing crosses it. */
function skirmishOn(board: Board = boardOf({ obstacles: [{ area: { x0: 0, z0: 9, x1: 20, z1: 11 }, height: 2, cover: "heavy", blocksMovement: true }] })) {
  const view = new RecordingView();
  const skirmish = new Skirmish({
    content: { terrains: [terrainOf()], props: [propOf("crate")], warbandTypes: LOOTING_HELL.warbandTypes, stats: STANDARD_STATS, parts: [] },
    generator: { generate: () => board },
    spaceFor: (made) => new FreeSpace(made),
    flow: new RealTimeFlow([chase, walk, landBlows, strike, declareWinner]),
    rules: new StandardBattleRules(),
    bus: new SimpleEventBus<BattleSessionEvent>(),
    random: new SeededRandom(1),
    randomFor: (seed) => new SeededRandom(seed),
    computer: () => new SimpleAi(),
    view,
  });
  skirmish.start();
  return { skirmish, view };
}

const side = (view: RecordingView, id: string) => view.last.sides.find((one) => one.id === id)!;
const fightersOf = (skirmish: Skirmish, sideId: string) => skirmish.state.fighters.filter((fighter) => fighter.sideId === sideId);

function play(skirmish: Skirmish, seconds: number): void {
  for (let passed = 0; passed < seconds; passed += STEP_SECONDS * 10) skirmish.frame(STEP_SECONDS * 10);
}

describe("a skirmish", () => {
  it("opens paused on the first terrain, the player against the computer with the first two warbands", () => {
    const { skirmish, view } = realSkirmish();
    expect(view.last.terrains.filter((choice) => choice.chosen)).toHaveLength(1);
    expect(view.last.paused).toBe(true);
    expect(view.last.sides.map((one) => [one.id, one.commander, one.warbandName])).toEqual([
      ["south", "player", MOB.name],
      ["north", "computer", COMPANY.name],
    ]);
    expect(skirmish.state.fighters).toEqual([]);
    expect(skirmish.props).toBe(LOOTING_HELL.battlefield?.props);
    expect(skirmish.parts).toBe(LOOTING_HELL.parts);
    expect(skirmish.sideIndex("north")).toBe(1);
  });

  it("sets fighters down in their side's strip, each with its kind's look", () => {
    const { skirmish, view } = realSkirmish();
    for (const recruit of MOB.recruits) skirmish.handle({ type: "addFighter", sideId: "south", recruitId: recruit.id });
    skirmish.handle({ type: "addFighter", sideId: "north", recruitId: COMPANY.recruits[0]!.id });
    skirmish.handle({ type: "addFighter", sideId: "west", recruitId: "x" });
    expect(fightersOf(skirmish, "south")).toHaveLength(MOB.recruits.length);
    expect(side(view, "south").fighters).toHaveLength(MOB.recruits.length);
    const [southStrip] = skirmish.state.board.deployment;
    for (const fighter of fightersOf(skirmish, "south")) expect(contains(southStrip!, fighter.at)).toBe(true);
    const first = fightersOf(skirmish, "south")[0]!;
    expect(skirmish.lookOf(first)).toBe(MOB.recruits.find((recruit) => recruit.id === first.recruitId)?.look ?? null);
    expect(skirmish.lookOf({ ...first, recruitId: "nobody" })).toBeNull();
  });

  it("keeps the fighters on a new board or terrain, but empties a side whose warband changes", () => {
    const { skirmish, view } = realSkirmish();
    skirmish.handle({ type: "addFighter", sideId: "south", recruitId: MOB.recruits[0]!.id });
    skirmish.handle({ type: "addFighter", sideId: "north", recruitId: COMPANY.recruits[0]!.id });
    const board = skirmish.state.board;
    skirmish.handle({ type: "newBoard" });
    expect(skirmish.state.board).not.toEqual(board);
    expect(skirmish.state.fighters).toHaveLength(2);
    const other = LOOTING_HELL.battlefield!.terrains.find((terrain) => terrain.id !== board.terrainId)!;
    skirmish.handle({ type: "chooseTerrain", terrainId: other.id });
    expect(skirmish.state.board.terrainId).toBe(other.id);
    expect(view.last.terrains.find((choice) => choice.chosen)?.label).toBe(other.name);
    expect(skirmish.state.fighters).toHaveLength(2);
    skirmish.handle({ type: "chooseWarband", sideId: "north", warbandTypeId: MOB.id });
    expect(side(view, "north").warbandName).toBe(MOB.name);
    expect(fightersOf(skirmish, "north")).toEqual([]);
    expect(fightersOf(skirmish, "south")).toHaveLength(1);
  });

  it("lets the player choose their own standing fighters only", () => {
    const { skirmish, view } = realSkirmish();
    skirmish.setUp({ terrainId: null, warbands: new Map(), fighters: 6 });
    const [a, b] = fightersOf(skirmish, "south");
    const enemy = fightersOf(skirmish, "north")[0]!;
    skirmish.handle({ type: "pointAtFighter", fighterId: a!.id, add: false });
    expect([...skirmish.selection]).toEqual([a!.id]);
    skirmish.handle({ type: "pointAtFighter", fighterId: b!.id, add: true });
    expect(skirmish.selection.size).toBe(2);
    skirmish.handle({ type: "pointAtFighter", fighterId: b!.id, add: true });
    expect([...skirmish.selection]).toEqual([a!.id]);
    skirmish.handle({ type: "deselect" });
    skirmish.handle({ type: "pointAtFighter", fighterId: enemy.id, add: false });
    skirmish.handle({ type: "pointAtFighter", fighterId: "nobody", add: false });
    expect(skirmish.selection.size).toBe(0);
    skirmish.handle({ type: "selectSide", sideId: "north" });
    expect(skirmish.selection.size).toBe(0);
    skirmish.handle({ type: "selectSide", sideId: "south" });
    expect(skirmish.selection.size).toBe(3);
    expect(view.last.hint).not.toBe(realSkirmish().view.last.hint);
  });

  it("sends the chosen fighters to the ground clicked, or at the enemy clicked", () => {
    const { skirmish } = realSkirmish();
    skirmish.setUp({ terrainId: null, warbands: new Map(), fighters: 4 });
    skirmish.handle({ type: "selectSide", sideId: "south" });
    const spot = { x: skirmish.state.board.width / 2, z: skirmish.state.board.depth / 2 };
    skirmish.handle({ type: "pointAtGround", at: spot });
    expect(fightersOf(skirmish, "south").every((fighter) => fighter.order.type === "moveTo")).toBe(true);
    const enemy = fightersOf(skirmish, "north")[0]!;
    skirmish.handle({ type: "pointAtFighter", fighterId: enemy.id, add: false });
    expect(fightersOf(skirmish, "south").every((fighter) => fighter.order.type === "attack" && fighter.order.targetId === enemy.id)).toBe(true);
    // The enemy's fighters are the computer's: none of them is chosen by clicking them.
    expect(skirmish.selection.has(enemy.id)).toBe(false);
  });

  it("plays out once unpaused: the computer attacks, fighters fall and come off the choice, and a side wins", () => {
    const { skirmish, view } = realSkirmish();
    skirmish.setUp({ terrainId: "open-field", warbands: new Map([["north", COMPANY.id]]), fighters: 4 });
    skirmish.handle({ type: "selectSide", sideId: "south" });
    skirmish.frame(1);
    expect(skirmish.state.clock).toBe(0);
    skirmish.handle({ type: "togglePause" });
    expect(view.last.pauseLabel).not.toBe(view.shown[0]!.pauseLabel);
    play(skirmish, WHOLE_BATTLE_SECONDS);
    expect(skirmish.state.winner).not.toBeNull();
    expect(view.last.banner).not.toBeNull();
    const fallen = skirmish.state.fighters.filter((fighter) => !isStanding(fighter));
    expect(fallen.length).toBeGreaterThan(0);
    for (const fighter of fallen) expect(skirmish.selection.has(fighter.id)).toBe(false);
  });

  it("can hand either side to the computer or the player", () => {
    const { skirmish, view } = realSkirmish();
    skirmish.setUp({ terrainId: null, warbands: new Map(), fighters: 2 });
    skirmish.handle({ type: "selectSide", sideId: "south" });
    skirmish.handle({ type: "setCommander", sideId: "south", commander: "computer" });
    expect(skirmish.selection.size).toBe(0);
    expect(side(view, "south").selectAll).toBeNull();
    skirmish.handle({ type: "setCommander", sideId: "north", commander: "player" });
    skirmish.handle({ type: "selectSide", sideId: "north" });
    expect(skirmish.selection.size).toBe(1);
    skirmish.handle({ type: "setCommander", sideId: "south", commander: "computer" });
    skirmish.handle({ type: "setCommander", sideId: "north", commander: "computer" });
    expect(view.last.hint).toBeTruthy();
  });

  it("clears a side and whatever of it was chosen", () => {
    const { skirmish, view } = realSkirmish();
    skirmish.setUp({ terrainId: null, warbands: new Map(), fighters: 4 });
    skirmish.handle({ type: "selectSide", sideId: "south" });
    skirmish.handle({ type: "clearSide", sideId: "south" });
    expect(fightersOf(skirmish, "south")).toEqual([]);
    expect(skirmish.selection.size).toBe(0);
    expect(side(view, "south").standingLabel).not.toBe(side(view, "north").standingLabel);
  });

  it("drops a bomb on the ground or the fighter clicked while bombs are out, instead of giving orders", () => {
    const { skirmish, view } = realSkirmish();
    skirmish.setUp({ terrainId: null, warbands: new Map(), fighters: 4 });
    const heard: BattleSessionEvent[] = [];
    const stop = skirmish.listen((event) => heard.push(event));
    const hintBefore = view.last.hint;
    skirmish.handle({ type: "selectSide", sideId: "south" });
    skirmish.handle({ type: "armBomb" });
    expect(view.last.bomb.chosen).toBe(true);
    expect(view.last.hint).not.toBe(hintBefore);
    const middle = { x: skirmish.state.board.width / 2, z: skirmish.state.board.depth / 2 };
    skirmish.handle({ type: "pointAtGround", at: middle });
    expect(fightersOf(skirmish, "south").some((fighter) => fighter.order.type === "moveTo")).toBe(false);
    const enemy = fightersOf(skirmish, "north")[0]!;
    skirmish.handle({ type: "pointAtFighter", fighterId: enemy.id, add: false });
    expect(fightersOf(skirmish, "south").some((fighter) => fighter.order.type === "attack")).toBe(false);
    expect(heard.filter((event) => event.type === "bombed").map((event) => event.type === "bombed" && event.at)).toEqual([middle, enemy.at]);
    expect(isStanding(skirmish.state.fighters.find((fighter) => fighter.id === enemy.id)!)).toBe(false);
    skirmish.handle({ type: "armBomb" });
    expect(view.last.bomb.chosen).toBe(false);
    skirmish.handle({ type: "pointAtGround", at: middle });
    expect(fightersOf(skirmish, "south").every((fighter) => fighter.order.type === "moveTo")).toBe(true);
    stop();
    skirmish.handle({ type: "armBomb" });
    skirmish.handle({ type: "pointAtGround", at: middle });
    expect(heard.filter((event) => event.type === "bombed")).toHaveLength(2);
  });

  it("tells the player a bomb off the board was refused", () => {
    const { skirmish, view } = skirmishOn(boardOf());
    skirmish.handle({ type: "armBomb" });
    skirmish.handle({ type: "pointAtGround", at: { x: -5, z: -5 } });
    expect(view.last.notice).not.toBeNull();
  });

  it("tells the player why an order of theirs was refused, until the next thing they do", () => {
    const { skirmish, view } = skirmishOn();
    skirmish.handle({ type: "addFighter", sideId: "south", recruitId: MOB.recruits[0]!.id });
    skirmish.handle({ type: "selectSide", sideId: "south" });
    skirmish.handle({ type: "pointAtGround", at: { x: 10, z: 18 } });
    expect(view.last.notice).not.toBeNull();
    skirmish.handle({ type: "deselect" });
    expect(view.last.notice).toBeNull();
  });

  it("redraws its panels now and then while the battle runs, and only when something changed", () => {
    const { skirmish, view } = skirmishOn(boardOf());
    skirmish.handle({ type: "togglePause" });
    const before = view.shown.length;
    skirmish.frame(STEP_SECONDS);
    expect(view.shown.length).toBe(before);
    skirmish.handle({ type: "addFighter", sideId: "south", recruitId: MOB.recruits[0]!.id });
    skirmish.handle({ type: "addFighter", sideId: "north", recruitId: COMPANY.recruits[0]!.id });
    const placed = view.shown.length;
    for (let frame = 0; frame < 30; frame += 1) skirmish.frame(STEP_SECONDS);
    expect(view.shown.length).toBeGreaterThan(placed);
    expect(view.shown.length).toBeLessThan(placed + 30);
  });

  it("sets up from a link: board, warbands and fighters shared between the sides", () => {
    const { skirmish, view } = realSkirmish();
    skirmish.setUp({ terrainId: "street", warbands: new Map([["south", COMPANY.id], ["north", MOB.id]]), fighters: 15 });
    expect(skirmish.state.board.terrainId).toBe("street");
    expect(side(view, "south").warbandName).toBe(COMPANY.name);
    expect(fightersOf(skirmish, "south")).toHaveLength(8);
    expect(fightersOf(skirmish, "north")).toHaveLength(7);
    expect(new Set(fightersOf(skirmish, "north").map((fighter) => fighter.recruitId)).size).toBe(Math.min(7, MOB.recruits.length));
  });

  it("refuses to start without terrain or warbands", () => {
    expect(() => skirmishOnContent({ terrains: [] })).toThrow();
    expect(() => skirmishOnContent({ warbandTypes: [] })).toThrow();
  });

  it("plays a warband against itself when the theme has only one", () => {
    const { view } = skirmishOnContent({ warbandTypes: [MOB] });
    expect(view.last.sides.map((one) => one.warbandName)).toEqual([MOB.name, MOB.name]);
  });
});

describe("trying things out in a skirmish", () => {
  const spot = { x: 10, z: 10 };

  it("sets a fighter of the side's warband down exactly where asked, even outside its strip", () => {
    const { skirmish } = skirmishOn(boardOf());
    skirmish.handle({ type: "placeFighterAt", sideId: "north", recruitId: COMPANY.recruits[1]!.id, at: spot });
    expect(fightersOf(skirmish, "north")).toMatchObject([{ recruitId: COMPANY.recruits[1]!.id, at: spot }]);
    expect(skirmish.sideWarband("north")).toBe(COMPANY);
  });

  it("puts a prop down that fighters then can't stand in, and takes it away again, keeping the fighters", () => {
    const { skirmish } = skirmishOn(boardOf());
    skirmish.handle({ type: "addFighter", sideId: "south", recruitId: MOB.recruits[0]!.id });
    skirmish.handle({ type: "placePropAt", propId: "crate", at: spot, turn: 0 });
    expect(skirmish.state.board.pieces).toEqual([{ propId: "crate", at: spot, turn: 0 }]);
    expect(fightersOf(skirmish, "south")).toHaveLength(1);
    skirmish.handle({ type: "placeFighterAt", sideId: "north", recruitId: COMPANY.recruits[0]!.id, at: spot });
    expect(fightersOf(skirmish, "north")[0]!.at).not.toEqual(spot);
    skirmish.handle({ type: "removePropAt", at: spot });
    expect(skirmish.state.board.pieces).toEqual([]);
    skirmish.handle({ type: "placeFighterAt", sideId: "north", recruitId: COMPANY.recruits[0]!.id, at: spot });
    expect(fightersOf(skirmish, "north")[1]!.at).toEqual(spot);
    expect(fightersOf(skirmish, "south")).toHaveLength(1);
  });

  it("leaves the board as it is for a prop it doesn't know or a spot with nothing on it", () => {
    const { skirmish } = skirmishOn(boardOf());
    const board = skirmish.state.board;
    skirmish.handle({ type: "placePropAt", propId: "nothing", at: spot, turn: 0 });
    skirmish.handle({ type: "removePropAt", at: spot });
    expect(skirmish.state.board).toBe(board);
  });

  it("gives a fighter on the board other stats, and ignores a fighter not on it", () => {
    const { skirmish } = skirmishOn(boardOf());
    skirmish.handle({ type: "addFighter", sideId: "north", recruitId: COMPANY.recruits[0]!.id });
    const fighter = fightersOf(skirmish, "north")[0]!;
    const stronger = { ...fighter.stats, fight: fighter.stats["fight"]! + 2 };
    skirmish.handle({ type: "setStats", fighterId: fighter.id, stats: stronger });
    skirmish.handle({ type: "setStats", fighterId: "nobody", stats: stronger });
    expect(fightersOf(skirmish, "north")[0]!.stats).toEqual(stronger);
    expect(skirmish.stats).toBe(STANDARD_STATS);
  });
});

function skirmishOnContent(content: Partial<Omit<SkirmishContent, "parts">>) {
  const view = new RecordingView();
  const skirmish = new Skirmish({
    content: { terrains: [terrainOf()], props: [], warbandTypes: LOOTING_HELL.warbandTypes, stats: STANDARD_STATS, parts: [], ...content },
    generator: { generate: () => boardOf() },
    spaceFor: (made) => new FreeSpace(made),
    flow: new RealTimeFlow([]),
    rules: new StandardBattleRules(),
    bus: new SimpleEventBus<BattleSessionEvent>(),
    random: new SeededRandom(1),
    randomFor: (seed) => new SeededRandom(seed),
    computer: () => new SimpleAi(),
    view,
  });
  skirmish.start();
  return { skirmish, view };
}

describe("the skirmish's words", () => {
  it("say something different for every refusal", () => {
    const refusals: BattleRefusal[] = [
      { code: "unknownSide", sideId: "x" },
      { code: "unknownRecruit", recruitId: "x" },
      { code: "unknownFighter", fighterId: "x" },
      { code: "notYourFighter", fighterId: "x" },
      { code: "fighterDown", fighterId: "x" },
      { code: "notAnEnemy", fighterId: "x" },
      { code: "noRoom" },
      { code: "unreachable" },
      { code: "offBoard" },
    ];
    expect(new Set(refusals.map(describeBattleRefusal)).size).toBe(refusals.length);
  });
});

describe("the skirmish's composition", () => {
  const view = new RecordingView();
  const random = new SeededRandom(1);

  it("refuses a theme with no battlefield, or a broken one", () => {
    expect(() => composeSkirmish({ view, random, randomFor: () => random, theme: { ...LOOTING_HELL, battlefield: undefined } })).toThrow();
    const broken = { ...LOOTING_HELL, battlefield: { props: [], terrains: [terrainOf({ layout: "maze" })] } };
    expect(() => composeSkirmish({ view, random, randomFor: () => random, theme: broken })).toThrow();
  });
});
