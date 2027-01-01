import { describe, expect, it, onTestFinished } from "vitest";
import type { WaitingModel } from "../../../src/application/view/campGrowthModel";
import type { LootLineModel } from "../../../src/application/view/haulModel";
import { FIGURE_SETS } from "../../../src/composition/figureSets";
import { wearingPack } from "../../../src/presentation/battle/fighterFigure";
import type { CampSceneModel } from "../../../src/presentation/camp/campScene";
import { bringingHome } from "../../../src/presentation/camp/road/campLook";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { building, fighter } from "../presentation/camp/campFixtures";
import { arrived } from "../support/arrived";
import { BEFORE_ANY_CAMP, CAMP_PLACES, wholeCampOf } from "../support/campPlaces";
import { campStageOf } from "../support/campStages";
import { CampWatch } from "../support/campWatch";
import { Marching } from "../support/marching";
import { sceneCamp } from "../support/sceneCamp";
import { sceneOfModels } from "../support/sceneOfModels";
import { DrawnBand } from "../support/solids";

const WARBAND = LOOTING_HELL.warbandTypes[0]!;
const { newcomers } = LOOTING_HELL.home.growth!;
/**
 * What a band comes home to in the first places of its camp: so much of all that may be there, whoever waits for the last of it
 * having just turned up, with so many buildings still to be begun; what it brings them to build with, how many of it are hurt
 * and how many have died, the last of them in this battle.
 */
const DAYS = [
  { what: "nobody yet, and no camp: only the ground right before the gate, with two hurt and one to bury", site: null, here: 0, unbuilt: 0, brings: [], dead: 1, hurt: 2 },
  { what: "a buyer who has just turned up, with loot for them, and somebody to bury by the gate", site: 0, here: 2, unbuilt: 1, brings: [], dead: 1, hurt: 1 },
  { what: "somebody who has just turned up, with one dead more for a grave that others lie in", site: 0, here: 3, unbuilt: 2, brings: [], dead: 8, hurt: 0 },
  { what: "a buyer who waits already, with somebody else who has just turned up, and half of those who went to be carried home", site: 0, here: 3, unbuilt: 2, brings: [], dead: 0, hurt: 3 },
  { what: "two who wait, and what each of them is to build with", site: 1, here: 5, unbuilt: 2, brings: ["gaping-jaw", "reliquary"], dead: 0, hurt: 0 },
  { what: "what somebody is to build with, and somebody else who has just turned up", site: 1, here: 4, unbuilt: 2, brings: ["cauldron-forge"], dead: 1, hurt: 2 },
] as const;
const BAND = 6;
/** How often everybody is looked at, in seconds, and for how long at most. */
const LOOK = Number(process.env["LOOK"] ?? 0.2);
const LONG = 400;
const LIMIT_MS = 300_000;
const ASPECT = 1;
/** All of them together go at least so far, in metres. */
const GO_FAR = 60;

const ids = (letter: string, count: number) => Array.from({ length: count }, (_, index) => `${letter}${index}`);
const thingOf = (improvementId: string) => newcomers.find((newcomer) => newcomer.improvementId === improvementId)?.needs?.lootId;
const propOf = (lootId: string) => LOOTING_HELL.loot.find(({ id }) => id === lootId)!.carried!.prop;
const line = (lootId: string, by: string, more: Partial<LootLineModel> = {}): LootLineModel => ({ lootId, isCoin: false, pieces: 1, by, inBothArms: true, isPay: false, isTakenHome: false, takenTo: null, name: lootId, detail: "", funds: 100, amount: "+100", ...more });

function campOn({ here, unbuilt, brings, dead, hurt }: (typeof DAYS)[number]): CampSceneModel {
  const there = wholeCampOf(WARBAND.id).improvements.slice(0, here).map(({ id }) => id);
  const one = (id: string, index: number, about = {}) => fighter(id, { recruitId: WARBAND.recruits[index % WARBAND.recruits.length]!.id, ...about });
  const waiting = (id: string, index: number): WaitingModel | null => {
    const { villager, asks } = newcomers.find(({ improvementId }) => improvementId === id)!;
    return index < here - unbuilt ? null : { villagerId: villager, name: villager, trade: "", asks, needs: "", isNew: index === here - 1, thing: null };
  };
  return sceneCamp({
    buildings: there.map((id, index) => {
      const comes = index === 0 ? null : waiting(id, index);
      return building(id, comes ? 0 : 1, { waiting: comes, comer: index === 0 ? null : newcomers.find(({ improvementId }) => improvementId === id)!.villager });
    }),
    band: ids("f", BAND).map((id, index) => one(id, index, { leader: index === 0, recovering: index >= BAND - hurt })),
    dead: ids("d", dead).map((id, index) => one(id, index + 1)),
    stowed: brings.map((ownerId) => ({ id: ownerId, ownerId, propId: propOf(thingOf(ownerId)!) })),
    lastBattle: {
      id: "b1",
      team: [...ids("f", BAND), ...ids("d", dead).slice(-1)],
      relic: null,
      haul: { loot: [...brings.map((takenTo, index) => line(thingOf(takenTo)!, `f${index + 1}`, { takenTo, funds: 0 })), line("painting", "f0"), line("silver-chalice", "f1", { inBothArms: false, pieces: 2 })], client: null, currency: "gold" },
    },
  });
}

describe("a camp on its way down the road, as its band comes home", () => {
  it.each(DAYS)("has $what; and nobody goes through anybody or anything, slides, or marches in step", { timeout: LIMIT_MS }, async (day) => {
    const models = sceneOfModels(onTestFinished);
    const model = campOn(day);
    const buried = model.dead.slice(0, -1).map(({ id }) => id);
    const camp = campStageOf(WARBAND.id, models, { still: () => false, seen: { dead: buried }, figures: FIGURE_SETS.pixel, grown: { place: { ...(day.site === null ? BEFORE_ANY_CAMP : CAMP_PLACES[day.site]!), leftAtGate: model.dead.length }, here: day.here } });
    const { stage, plan, look, whereabouts, cast, litters, drawn } = camp;
    stage.build(model.buildings);
    stage.settle(model, false);
    stage.bury();
    await drawn(false);
    const inHand = new DrawnBand(models.library);
    const watch = new CampWatch(camp, plan, look, inHand);
    const marching = new Marching(1 / LOOK);
    const everybody = [...model.band, ...model.dead].flatMap((each) => look.figureOf(each) ?? []);
    const things = [look.lootModel("painting")!, ...model.stowed.map(({ propId }) => look.sceneryModel(`props/${propId}`))];
    await watch.takeIn([...cast().map(({ figure }) => figure), ...everybody, ...things.map((thing) => bringingHome(everybody[0]!, thing)), wearingPack(everybody[0]!, look.pack!)], (name) => name.startsWith("grave"));

    const newest = model.buildings.at(-1)?.waiting;
    const said = new Set<string>();
    const isLaidDown = (ownerId: string) => stage.models.isShown(`stowed ${ownerId} 0`);
    expect(model.stowed.map(({ ownerId }) => isLaidDown(ownerId))).toEqual(model.stowed.map(() => false));
    const isOver = () => (!newest || said.has(newest.asks)) && model.stowed.every(({ ownerId }) => isLaidDown(ownerId)) && stage.goodsHome.seen.isSettled && stage.walkers.every(({ id }) => whereabouts.rounds.has(id)) && !model.dead.some(({ id }) => stage.isCarried(id));
    const busy = () => stage.walkers.map(({ id }) => id).filter((id) => id === newest?.villagerId || !whereabouts.rounds.has(id));
    let now = 0;
    for (; now < LONG && !isOver(); now += LOOK) {
      await arrived(models.library);
      stage.update(LOOK, ASPECT, true);
      stage.bury();
      for (const { words } of stage.speech.spoken) said.add(words);
      watch.look(`after ${now.toFixed(1)} s`, cast(), busy(), litters());
      marching.look(stage.band, cast());
    }
    expect.soft(isOver()).toBe(true);
    // Before anybody is there to buy it, loot is sold on the way.
    expect.soft(stage.goodsHome.goods.sales.length > 0).toBe(model.buildings.length > 0);
    watch.expectNothingAmiss(GO_FAR);
    expect(marching.all).toEqual([]);
  });
});
