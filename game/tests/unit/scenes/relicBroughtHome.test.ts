import { describe, expect, it, onTestFinished } from "vitest";
import type { CampSceneModel } from "../../../src/presentation/camp/campScene";
import { borneAs } from "../../../src/presentation/camp/onFoot/bearing";
import { bringingHome } from "../../../src/presentation/camp/road/campLook";
import { CEMETERY_BACK, CEMETERY_GATE } from "../../../src/presentation/camp/road/cemetery";
import { turnedBetween, turnToward } from "../../../src/presentation/camp/road/ground";
import { Vector3 } from "../../../src/presentation/space/vector3";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { building, fighter, relic } from "../presentation/camp/campFixtures";
import { arrived } from "../support/arrived";
import { campStageOf } from "../support/campStages";
import { CampWatch } from "../support/campWatch";
import { handsOffIt } from "../support/handsOn";
import { Marching } from "../support/marching";
import { sceneCamp } from "../support/sceneCamp";
import { sceneOfModels } from "../support/sceneOfModels";
import { DrawnBand } from "../support/solids";

/** So many are left of the band, all but the last of whom fought, the leader with them. */
const BAND = 9;
const TOE = "toe-of-st-servatius";
const KEEPER = "relic-keeper";
/** What a relic may come home to: a small Reliquary or a large one, with so many relics in it, by how many are hurt and dead. */
const HOMECOMINGS = [
  { what: "one of them hurt", level: 1, before: 0, hurt: 1, fell: 0 },
  { what: "one dead and one hurt", level: 1, before: 1, hurt: 1, fell: 1 },
  { what: "nobody hurt", level: 2, before: 7, hurt: 0, fell: 0 },
] as const;
/** How often everybody is looked at, in seconds, and for how long at most. */
const LOOK = Number(process.env["LOOK"] ?? 0.2);
const LONG = 400;
const LIMIT_MS = 300_000;
const ASPECT = 1;
/** All of them together go at least so far, in metres. */
const GO_FAR = 200;
/** A relic is let go of this near to where it stands from then on, in metres: it is only set down. */
const SET_DOWN = 0.08;
/** The hollows of both her hands are no further than this from it all the way home, in metres. */
const IN_HAND = 0.06;
/** Whoever sees a relic set in is this near to it at most, in metres, and turned to it but for so many degrees. */
const LOOKS_ON = { from: 7, aside: 5 } as const;
/** Whoever is no further than this from the cemetery's gate, or behind it, is by the graves, in metres. */
const BY_THE_GRAVES = 6;

const ids = (letter: string, count: number) => Array.from({ length: count }, (_, index) => `${letter}${index}`);

/** A camp that a battle has brought a relic to, the last of so many there. */
function campAfter({ level, before, hurt, fell }: Omit<(typeof HOMECOMINGS)[number], "what">, { recruits }: (typeof LOOTING_HELL.warbandTypes)[number], buildings: readonly string[]): CampSceneModel {
  const one = (id: string, index: number, about = {}) => fighter(id, { recruitId: recruits[index % recruits.length]!.id, ...about });
  return sceneCamp({
    buildings: buildings.map((id) => building(id, level, id === "reliquary" ? { relics: ids("", before + 1).map(() => relic(TOE)) } : {})),
    band: ids("f", BAND).map((id, index) => one(id, index, { leader: index === 0, recovering: index > 0 && index <= hurt })),
    dead: ids("d", fell).map((id, index) => one(id, index + 1)),
    lastBattle: { id: "b1", team: [...ids("f", BAND - 1), ...ids("d", fell)], relic: { lootId: TOE, bearerId: KEEPER }, haul: null },
  });
}

describe("a relic brought home from a battle", () => {
  it.each(HOMECOMINGS)("is set in its window, with $what, and nobody goes through anybody or anything, slides, or marches in step", { timeout: LIMIT_MS }, async (after) => {
    const warband = LOOTING_HELL.warbandTypes[0]!;
    const models = sceneOfModels(onTestFinished);
    const camp = campStageOf(warband.id, models, { still: () => false, seen: {} });
    const { stage, plan, look, improvements, whereabouts, things, cast, litters, drawn } = camp;
    const model = campAfter(after, warband, improvements.map(({ id }) => id));
    stage.build(model.buildings);
    stage.settle(model, false);
    stage.bury();
    await drawn(false);
    const band = new DrawnBand(models.library);
    const borne = borneAs(look);
    const watch = new CampWatch(camp, plan, look, band);
    const marching = new Marching(1 / LOOK);
    const everybody = [...model.band, ...model.dead].flatMap((each) => look.figureOf(each) ?? []);
    await watch.takeIn([...cast().map(({ figure }) => figure), ...everybody, bringingHome(look.figureOf({ villagerId: KEEPER })!, look.relicModel(TOE)!)], (name) => name.startsWith("grave"));

    const window = `relic reliquary ${after.before}`;
    const isInItsWindow = () => stage.models.isShown(window);
    const isOver = () => isInItsWindow() && stage.walkers.every(({ id }) => whereabouts.rounds.has(id)) && !model.dead.some(({ id }) => stage.isCarried(id));
    const carriers = new Set<string>();
    const cameBy = new Set<string>();
    let inHerArms: Vector3 | null = null;
    let handedOver: { readonly from: Vector3 | null; readonly people: ReturnType<typeof cast> } | null = null;
    expect(isInItsWindow()).toBe(false);
    for (let now = 0; now < LONG && !isOver(); now += LOOK) {
      // Moves they still lack are made ready meanwhile.
      await arrived(models.library);
      stage.update(LOOK, ASPECT, true);
      stage.bury();
      watch.lookAtWhoeverIsBusy(`after ${now.toFixed(1)} s`, cast(), litters());
      marching.look(stage.band, cast());
      for (const { front, rear } of litters()) for (const id of [front, rear]) carriers.add(id);
      for (const { id, x, z } of cast()) if (x < CEMETERY_GATE.x + BY_THE_GRAVES && z < CEMETERY_BACK) cameBy.add(id);
      if (!handedOver && isInItsWindow()) handedOver = { from: inHerArms, people: cast() };
      const keeper = stage.band.poses.find(({ id }) => id === KEEPER);
      const isOnHerWay = cast().some(({ id, setIn }) => id === KEEPER && !setIn);
      if (keeper && isOnHerWay) expect(handsOffIt(band, keeper, borne) ?? 0, `after ${now.toFixed(1)} s`).toBeLessThan(IN_HAND);
      inHerArms = keeper?.held.find(({ part }) => part.model === look.relicModel(TOE))?.at.getTranslation() ?? null;
      // It is in one place at a time.
      expect(isInItsWindow() && inHerArms !== null).toBe(false);
    }
    expect(isOver()).toBe(true);

    const there = Vector3.of(things().get(window)![0]!.getAbsolutePosition());
    const { from, people } = handedOver!;
    expect(from!.subtract(there).length()).toBeLessThan(SET_DOWN);
    const walkers = model.lastBattle!.team!.filter((id) => !carriers.has(id) && model.band.some((one) => one.id === id && !one.recovering));
    expect(walkers).not.toEqual([]);
    const lookOn = people.filter(({ id, x, z, turn, pose }) => walkers.includes(id) && !pose.over && Math.hypot(x - there.x, z - there.z) < LOOKS_ON.from && Math.abs(turnedBetween(turn, turnToward({ x, z }, there))) < LOOKS_ON.aside);
    expect(lookOn.map(({ id }) => id).toSorted()).toEqual(after.fell > 0 ? [] : walkers.toSorted());
    expect(walkers.filter((id) => cameBy.has(id))).toEqual(after.fell > 0 ? walkers : []);
    watch.expectNothingAmiss(GO_FAR);
    expect(marching.all).toEqual([]);
    expect(marching.walkedTogether).not.toEqual([]);
  });
});
