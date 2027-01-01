import { describe, expect, it, onTestFinished } from "vitest";
import type { ClientModel, LootLineModel } from "../../../src/application/view/haulModel";
import { FIGURE_SETS } from "../../../src/composition/figureSets";
import { wearingPack } from "../../../src/presentation/battle/fighterFigure";
import type { CampSceneModel } from "../../../src/presentation/camp/campScene";
import { bringing, bringingHome } from "../../../src/presentation/camp/road/campLook";
import { Matrix } from "../../../src/presentation/space/matrix";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { building, fighter } from "../presentation/camp/campFixtures";
import { arrived } from "../support/arrived";
import { campStageOf } from "../support/campStages";
import { CampWatch } from "../support/campWatch";
import { Marching } from "../support/marching";
import { sceneCamp, THERE_FOR_GOOD } from "../support/sceneCamp";
import { sceneOfModels } from "../support/sceneOfModels";
import { DrawnBand } from "../support/solids";

/** So many are left of the band, all but the last of whom fought, the leader with them. */
const BAND = 9;
const STRONGBOX = "iron-strongbox";
const OFFICER = "customs-devil";
const line = (lootId: string, funds: number, by: string | null, more: Partial<LootLineModel> = {}): LootLineModel => ({ lootId, isCoin: false, pieces: 1, by, inBothArms: false, isPay: false, isTakenHome: false, takenTo: null, name: lootId, detail: "", funds, amount: `+${funds}`, ...more });
const PAY = line("mammons-gold", 300, null, { isCoin: true, pieces: 300, isPay: true });
const LOOT = [line("painting", 120, "f1", { inBothArms: true }), line("painting", 120, "f3", { inBothArms: true }), line("silver-chalice", 160, "f2", { pieces: 2 }), line("brass-candlestick", 40, "f3"), line("brass-candlestick", 80, "f5", { pieces: 2 })];
const client = (villagerId: string, about: Partial<ClientModel> = {}): ClientModel => ({ villagerId, name: villagerId, trade: "Client", waits: "Waits", verdict: "Pays", isServed: true, takes: null, ...about });

/** What a band may come home with, and to whom: a camp with a small Fence's Stall, a large one or none, by how many are hurt and dead. */
const HOMECOMINGS = [
  { what: "a strongbox for whoever wanted it, and loot to sell at a large stall", stall: 2, hurt: 0, fell: 0, loot: [...LOOT, PAY], client: client("goosewife", { takes: { propId: STRONGBOX, broughtBy: "f4" } }), drolleries: [] },
  { what: "word that somebody is dead, loot for a small stall, one dead and one hurt", stall: 1, hurt: 1, fell: 1, loot: [...LOOT.slice(1), PAY], client: client("priest"), drolleries: [] },
  { what: "loot from a raid, with no stall to sell it at", stall: 0, hurt: 1, fell: 0, loot: LOOT.slice(1), client: null, drolleries: [] },
  { what: "nothing for whoever waits", stall: 2, hurt: 2, fell: 0, loot: [], client: client("goosewife", { isServed: false }), drolleries: [] },
  { what: "a strongbox and more past Hell's customs, for whoever has a small stall", stall: 1, hurt: 1, fell: 0, loot: [...LOOT, PAY], client: client("fence", { takes: { propId: STRONGBOX, broughtBy: "f4" } }), drolleries: ["customs"] },
  { what: "a strongbox for whoever has a large stall, and nothing to sell", stall: 2, hurt: 0, fell: 0, loot: [PAY], client: client("fence", { takes: { propId: STRONGBOX, broughtBy: "f4" } }), drolleries: [] },
  { what: "loot past Hell's customs, by a leader with their arms full, and nobody who waits for it", stall: 1, hurt: 0, fell: 0, loot: [line("painting", 120, "f0", { inBothArms: true }), ...LOOT], client: null, drolleries: ["customs"] },
  { what: "the last of three papers, for whoever has the others already", stall: 0, hurt: 0, fell: 0, loot: [], client: client("watchman", { takes: { propId: "notarys-hand", broughtBy: "f1" } }), drolleries: ["permit"], had: ["permit-form", "permit-seal"] },
] as const;
/** How often everybody is looked at, in seconds, and for how long at most. */
const LOOK = Number(process.env["LOOK"] ?? 0.2);
const LONG = 400;
const LIMIT_MS = 300_000;
const ASPECT = 1;
/** All of them together go at least so far, in metres. */
const GO_FAR = 150;
/** Whoever sets something down has it that near to where it stands from then on as they let go of it, in metres, and turns it no further than this on its way there out of their arms, in degrees. */
const SET_DOWN = 0.1;
const TURNED = 20;

const ids = (letter: string, count: number) => Array.from({ length: count }, (_, index) => `${letter}${index}`);

/** How far apart the ways are that the fronts of the same thing look in two places, in degrees. */
function turnedBy(one: Matrix, other: Matrix): number {
  const [a, b] = [one, other].map(({ m }) => Math.atan2(m[8]!, m[10]!)) as [number, number];
  return (Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) * 180) / Math.PI;
}

/** A camp that a band comes home to with this. */
function campAfter({ stall, hurt, fell, loot, client: wanted, drolleries, ...rest }: (typeof HOMECOMINGS)[number], { recruits }: (typeof LOOTING_HELL.warbandTypes)[number], buildings: readonly string[]): CampSceneModel {
  const one = (id: string, index: number, about = {}) => fighter(id, { recruitId: recruits[index % recruits.length]!.id, ...about });
  return sceneCamp({
    drolleries: [...THERE_FOR_GOOD, ...drolleries],
    buildings: buildings.map((id) => building(id, id === "fences-stall" ? stall : 2)),
    band: ids("f", BAND).map((id, index) => one(id, index, { leader: index === 0, recovering: index >= BAND - 1 - hurt && index < BAND - 1 })),
    dead: ids("d", fell).map((id, index) => one(id, index + 1)),
    stowed: ["had" in rest ? rest.had : [], wanted?.takes?.propId ?? []].flat().map((propId, index) => ({ id: `mission ${index}`, ownerId: wanted!.villagerId, propId })),
    lastBattle: { id: "b1", team: [...ids("f", BAND - 1), ...ids("d", fell)], relic: null, haul: { loot, client: wanted, currency: "gold" } },
  });
}

describe("what a battle brought, on its way home", () => {
  it.each(HOMECOMINGS)("is handed over, put away and sold: $what; and nobody goes through anybody or anything, slides, or marches in step", { timeout: LIMIT_MS }, async (after) => {
    const warband = LOOTING_HELL.warbandTypes[0]!;
    const models = sceneOfModels(onTestFinished);
    const camp = campStageOf(warband.id, models, { still: () => false, seen: {}, figures: FIGURE_SETS.pixel });
    const { stage, plan, look, improvements, whereabouts, cast, litters, drawn } = camp;
    const model = campAfter(after, warband, improvements.map(({ id }) => id));
    stage.build(model.buildings);
    stage.settle(model, false);
    stage.bury();
    await drawn(false);
    const inHand = new DrawnBand(models.library);
    const watch = new CampWatch(camp, plan, look, inHand);
    const marching = new Marching(1 / LOOK);
    const everybody = [...model.band, ...model.dead].flatMap((each) => look.figureOf(each) ?? []);
    const given = after.client?.takes ? look.sceneryModel(`props/${after.client.takes.propId}`) : null;
    const things = [look.lootModel("painting")!, ...(given ? [given] : [])];
    const laden = things.flatMap((thing) => [bringing(everybody[0]!, thing), bringingHome(everybody[0]!, thing)]);
    await watch.takeIn([...cast().map(({ figure }) => figure), ...everybody, ...laden, wearingPack(everybody[0]!, look.pack!)], (name) => name.startsWith("grave"));

    const puts = given ? `stowed ${after.client!.villagerId} ${model.stowed.length - 1}` : null;
    const isPutAway = () => puts !== null && stage.models.isShown(puts);
    const inTheirArms = () => stage.band.poses.find(({ id }) => id === after.client?.villagerId)?.held.find(({ part }) => part.model === given)?.at ?? null;
    /** Where the thing was as they still stood with it, and as they let go of it. */
    const seen = { stoodWith: null as Matrix | null, letGoOf: null as Matrix | null };
    const isOnTheirWay = () => stage.walkers.some(({ id }) => id === after.client?.villagerId);
    /** Whether they have been seen to leave it there. */
    let hasLeftIt = false;
    const isOver = () => (puts === null || (hasLeftIt && !isOnTheirWay())) && !stage.goodsHome.walkHome.isMet && stage.goodsHome.seen.isSettled && stage.walkers.every(({ id }) => whereabouts.rounds.has(id)) && !model.dead.some(({ id }) => stage.isCarried(id));
    expect(stage.goodsHome.walkHome.isMet).toBe(after.client !== null || after.drolleries.length > 0);
    // Those who live there on their own rounds are looked at elsewhere, but for whoever waited for the band.
    const busy = () => stage.walkers.map(({ id }) => id).filter((id) => id === after.client?.villagerId || !whereabouts.rounds.has(id));
    const isStopped = after.drolleries.some((id) => id === "customs");
    /** What the devil at the customs' desk is seen doing while the band is held up there. */
    const atTheDesk = new Set<string>();
    let now = 0;
    for (; now < LONG && !isOver(); now += LOOK) {
      // Moves they still lack are made ready meanwhile.
      await arrived(models.library);
      stage.update(LOOK, ASPECT, true);
      stage.bury();
      const clip = cast().find(({ id }) => id === OFFICER)?.pose.clip;
      if (clip && stage.speech.spoken.length > 0 && stage.goodsHome.walkHome.isMet) atTheDesk.add(clip);
      watch.look(`after ${now.toFixed(1)} s`, cast(), busy(), litters());
      marching.look(stage.band, cast());
      // It is in one place at a time.
      const inArms = inTheirArms();
      expect(isPutAway() && inArms !== null, `after ${now.toFixed(1)} s`).toBe(false);
      hasLeftIt ||= isPutAway() && stage.goodsHome.goods.keeper === null && isOnTheirWay();
      if (inArms) seen.letGoOf = inArms;
      if (inArms && !cast().find(({ id }) => id === after.client!.villagerId)?.setIn) seen.stoodWith = inArms;
    }
    expect.soft(isOver()).toBe(true);
    // Without that drollery he goes on with what he was at, whoever comes by.
    expect.soft(["at-desk", "stamp"].map((clip) => atTheDesk.has(clip))).toEqual(isStopped ? [true, true] : [false, false]);
    expect(isPutAway()).toBe(puts !== null);
    if (puts) {
      const stands = Matrix.of(camp.things().get(puts)![0]!.getWorldMatrix());
      expect(seen.letGoOf!.getTranslation().subtract(stands.getTranslation()).length()).toBeLessThan(SET_DOWN);
      expect(turnedBy(seen.stoodWith!, stands)).toBeLessThan(TURNED);
    }
    watch.expectNothingAmiss(GO_FAR);
    expect(marching.all).toEqual([]);
  });
});
