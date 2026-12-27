import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NullEngine, Scene } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { CampBand } from "../../../src/presentation/camp/babylon/campBand";
import type { PersonsPlace } from "../../../src/presentation/camp/babylon/campStage";
import type { CampSceneModel } from "../../../src/presentation/camp/campScene";
import { CEMETERY_GATE } from "../../../src/presentation/camp/road/cemetery";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { building, fighter, YET_TO_FIGHT } from "../presentation/camp/campFixtures";
import { arrived } from "../support/arrived";
import { campStageOf } from "../support/campStages";
import { CampWatch } from "../support/campWatch";
import { DrawnBand } from "../support/solids";

const PUBLIC = join(import.meta.dirname, "../../../public");
const readModel = (url: string) => Promise.resolve(new Uint8Array(readFileSync(join(PUBLIC, url))));
const BAND = 12;
/** How often everybody is looked at, in seconds, and for how long at most. */
const LOOK = 0.2;
const LONG = 500;
const ASPECT = 1;
/** Whoever is in the cemetery, or this near to its gate, in metres, is watched whatever they do. */
const BY_THE_GATE = 4;
/** All of them together go at least so far, in metres. */
const GO_FAR = 100;
/** So many lie in the cemetery at the end, so many of them have only just fallen, and so many are hurt: in a battle, from which all but one walk home, or, by hand, in the camp before the player's eyes. */
const LOSSES = [{ where: "from a battle", dead: 6, fell: 3, hurt: 2 }, { where: "in the camp", dead: 2, fell: 1, hurt: 1 }] as const;

let scene: Scene;
let library: ModelLibrary;
beforeEach(() => {
  scene = new Scene(new NullEngine());
  library = new ModelLibrary(scene, readModel);
});
afterEach(() => {
  vi.restoreAllMocks();
  scene.getEngine().dispose();
});

const ids = (letter: string, count: number) => Array.from({ length: count }, (_, index) => `${letter}${index}`);

describe.each(LOOTING_HELL.warbandTypes)("as the dead of $id are buried, their graves marked and the hurt brought to their beds, nobody goes through anybody or slides over the ground", ({ id: warbandId, recruits }) => {
  it.each(LOSSES)("$fell dead and $hurt hurt $where, until everybody is back where they belong", { timeout: 400_000 }, async ({ where, dead, fell, hurt }) => {
    const shown = vi.spyOn(CampBand.prototype, "show");
    const cast = () => shown.mock.lastCall![0];
    const { stage, plan, look, improvements, whereabouts } = campStageOf(warbandId, scene, library, false, { buildings: new Map(), seen: { battles: 0, fallen: { hurt: new Set(), dead: new Set(ids("d", dead - fell)) } } });
    const one = (id: string, index: number, about = {}) => fighter(id, { recruitId: recruits[index % recruits.length]!.id, ...about });
    // One of the band stayed in camp.
    const lastBattle = where === "in the camp" ? YET_TO_FIGHT : { number: 1, team: [...ids("f", BAND - 1), ...ids("d", dead).slice(dead - fell)] };
    const all = ids("d", dead).map((id, index) => one(id, index + 1));
    const campWith = (buried: number, isHurt: (index: number) => boolean): CampSceneModel => ({
      buildings: improvements.map(({ id }) => building(id, 1)),
      band: [...ids("f", BAND).map((id, index) => one(id, index, { leader: index === 0, recovering: isHurt(index) })), ...all.slice(buried)],
      dead: all.slice(0, buried),
      lastBattle,
      missions: [],
      selected: null,
    });
    const isLoaded = async () => {
      await arrived(library);
      stage.update(0, ASPECT, false);
      return !stage.loading && stage.band.poses.length === cast().length;
    };
    const settleAs = async (model: CampSceneModel, isLookedAt: boolean) => {
      stage.build(model.buildings);
      stage.settle(model, isLookedAt);
      stage.bury(look);
      await expect.poll(isLoaded, { interval: 1 }).toBe(true);
    };
    if (where === "in the camp") await settleAs(campWith(dead - fell, () => false), false);
    await settleAs(campWith(dead, (index) => index > 0 && index <= hurt), where === "in the camp");
    const watch = new CampWatch(stage, plan, look, new DrawnBand(library));
    // Those still on their way out of the gate too: what they hold has to be known before they are seen.
    const everybody = ids("f", BAND).map((id, index) => one(id, index));
    await watch.takeIn([...cast().map(({ figure }) => figure), ...[...everybody, ...all].flatMap((each) => look.figureOf(each) ?? [])], (name) => name.startsWith("grave"));

    const markers = stage.models.names.filter((name) => name.startsWith("marker of grave"));
    expect(markers).toHaveLength(fell);
    const isMarked = () => markers.every((name) => stage.models.isShown(name)) && !cast().some(({ left }) => left);
    const isOver = () => ![...all, ...ids("f", BAND).map((id) => ({ id }))].some(({ id }) => stage.isCarried(id)) && isMarked() && stage.walkers.every(({ id }) => whereabouts.rounds.has(id));
    expect(isOver()).toBe(false);
    for (let now = 0; now < LONG && !isOver(); now += LOOK) {
      // The moves of whoever carries are made ready meanwhile.
      await arrived(library);
      stage.update(LOOK, ASPECT, true);
      stage.bury(look);
      const isWatched = ({ id, ground }: PersonsPlace) => ground.x < CEMETERY_GATE.x + BY_THE_GATE || stage.walkers.some((walker) => walker.id === id);
      watch.look(`after ${now.toFixed(1)} s`, cast(), stage.places.filter(isWatched).map(({ id }) => id), shown.mock.lastCall![1]);
    }
    expect(isOver()).toBe(true);
    expect(watch.overlaps.all).toEqual([]);
    expect(watch.treads.all).toEqual([]);
    expect(watch.slides.all).toEqual([]);
    expect(watch.slides.metres).toBeGreaterThan(GO_FAR);
  });
});
