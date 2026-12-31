import { describe, expect, it, onTestFinished } from "vitest";
import type { CampSceneModel } from "../../../src/presentation/camp/campScene";
import { DROLLERIES } from "../../../src/presentation/camp/onFoot/home/whatGoesWrong";
import { building, fighter, YET_TO_FIGHT } from "../presentation/camp/campFixtures";
import { arrived } from "../support/arrived";
import { campStageOf } from "../support/campStages";
import { CampWatch } from "../support/campWatch";
import { sceneCamp, THERE_FOR_GOOD } from "../support/sceneCamp";
import { sceneOfModels } from "../support/sceneOfModels";
import { DrawnBand } from "../support/solids";
import { PLAYED_WARBANDS } from "../support/warbands";

const BAND = 12;
/** How often everybody is looked at, in seconds, and for how long at most. */
const LOOK = 0.2;
const LONG = 600;
const ASPECT = 1;
/** All of them together go at least so far, in metres. */
const GO_FAR = 100;
/** Whoever has fallen off a stretcher is where they come to lie (`Spilled.loose`). */
const LIES_THERE = 1;
/** Somebody falls off the stretcher, and all the dead are tipped into their graves. */
const FUNNY = [DROLLERIES.fallsOff, DROLLERIES.tippedIn];
/**
 * So many lie in the cemetery at the end, so many of them have only just fallen, and so many are hurt: in a battle, from which all
 * but one walk home, or, by hand, in the camp before the player's eyes. Whether everything is built there or nothing yet, and
 * what is funny about it, if anything.
 */
const LOSSES = [
  { where: "from a battle", dead: 6, fell: 3, hurt: 2, as: "in earnest", drolleries: [], isBuilt: true },
  { where: "in the camp", dead: 2, fell: 1, hurt: 1, as: "in earnest", drolleries: [], isBuilt: true },
  { where: "from a battle", dead: 4, fell: 2, hurt: 1, as: "badly", drolleries: FUNNY, isBuilt: true },
  { where: "in the camp", dead: 1, fell: 1, hurt: 0, as: "badly", drolleries: FUNNY, isBuilt: true },
  { where: "from the first battle", dead: 1, fell: 1, hurt: 0, as: "badly", drolleries: FUNNY, isBuilt: false },
] as const;

const ids = (letter: string, count: number) => Array.from({ length: count }, (_, index) => `${letter}${index}`);

describe.each(PLAYED_WARBANDS)("as the dead of $id are buried, their graves marked and the hurt brought to their beds, nobody goes through anybody or slides over the ground", ({ id: warbandId, recruits }) => {
  it.each(LOSSES)("$fell dead and $hurt hurt $where, carried $as, until everybody is back where they belong", { timeout: 400_000 }, async ({ where, dead, fell, hurt, drolleries, isBuilt }) => {
    const models = sceneOfModels(onTestFinished);
    const { stage, plan, look, improvements, whereabouts, cast, litters, things, drawn } = campStageOf(warbandId, models, { still: () => false, seen: { dead: ids("d", dead - fell) } });
    const one = (id: string, index: number, about = {}) => fighter(id, { recruitId: recruits[index % recruits.length]!.id, ...about });
    // One of the band stayed in camp.
    const lastBattle = where === "in the camp" ? YET_TO_FIGHT : { id: "b1", team: [...ids("f", BAND - 1), ...ids("d", dead).slice(dead - fell)], relic: null, haul: null };
    const all = ids("d", dead).map((id, index) => one(id, index + 1));
    const campWith = (buried: number, isHurt: (index: number) => boolean): CampSceneModel => sceneCamp({
      buildings: isBuilt ? improvements.map(({ id }) => building(id, 1)) : [],
      band: [...ids("f", BAND).map((id, index) => one(id, index, { leader: index === 0, recovering: isHurt(index) })), ...all.slice(buried)],
      dead: all.slice(0, buried),
      lastBattle,
      drolleries: [...THERE_FOR_GOOD, ...drolleries],
    });
    const settleAs = async (model: CampSceneModel, isLookedAt: boolean) => {
      stage.build(model.buildings);
      stage.settle(model, isLookedAt);
      stage.bury();
      await drawn(false);
    };
    if (where === "in the camp") await settleAs(campWith(dead - fell, () => false), false);
    await settleAs(campWith(dead, (index) => index > 0 && index <= hurt), where === "in the camp");
    const watch = new CampWatch({ stage, things }, plan, look, new DrawnBand(models.library));
    // Those still on their way out of the gate too: what they hold has to be known before they are seen.
    const everybody = ids("f", BAND).map((id, index) => one(id, index));
    await watch.takeIn([...cast().map(({ figure }) => figure), ...[...everybody, ...all].flatMap((each) => look.figureOf(each) ?? [])], (name) => name.startsWith("grave"));

    const markers = stage.models.names.filter((name) => name.startsWith("marker of grave"));
    expect(markers).toHaveLength(fell);
    const isMarked = () => markers.every((name) => stage.models.isShown(name)) && !cast().some(({ left }) => left);
    const isOver = () => ![...all, ...ids("f", BAND).map((id) => ({ id }))].some(({ id }) => stage.isCarried(id)) && isMarked() && stage.walkers.every(({ id }) => whereabouts.rounds.has(id));
    expect(isOver()).toBe(false);
    const [lost, tipped, said] = [new Set<string>(), new Set<string>(), new Map<string, string>()];
    for (let now = 0; now < LONG && !isOver(); now += LOOK) {
      // The moves of whoever carries are made ready meanwhile.
      await arrived(models.library);
      stage.update(LOOK, ASPECT, true);
      stage.bury();
      watch.lookAtWhoeverIsBusy(`after ${now.toFixed(1)} s`, cast(), litters());
      for (const { key, by, words } of stage.speech.spoken) said.set(key, `${by}: ${words}`);
      for (const { carries, tips } of litters()) if (carries && tips?.rider.loose === LIES_THERE) (tips.rider.sunk > 0 ? tipped : lost).add(carries);
    }
    expect(isOver()).toBe(true);
    const isFunny = drolleries.length > 0;
    expect(lost.size).toBe(isFunny ? 1 : 0);
    expect([...tipped].toSorted()).toEqual(isFunny ? ids("d", dead).slice(dead - fell) : []);
    // The one who was brought first was a woman, as all of the band.
    expect([...said.values()]).toEqual(["priest: She was the best of us.", "priest: They were both the best of us.", "priest: They were all the best of us."].slice(0, fell));
    watch.expectNothingAmiss(GO_FAR);
  });
});
