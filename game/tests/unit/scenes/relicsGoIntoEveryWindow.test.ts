import { isRelic } from "../../../src/domain/model/loot";
import type { AbstractMesh } from "@babylonjs/core";
import { describe, expect, it, onTestFinished } from "vitest";
import { borneAs } from "../../../src/presentation/camp/onFoot/bearing";
import { RelicOnItsWay } from "../../../src/presentation/camp/onFoot/home/relicOnItsWay";
import { settingInAt, wayInto } from "../../../src/presentation/camp/onFoot/home/relicWindow";
import { WAYS_IN } from "../../../src/presentation/camp/onFoot/home/settingIn";
import { castAs } from "../../../src/presentation/camp/people/cast";
import { bringingHome } from "../../../src/presentation/camp/road/campLook";
import { groundUnderfoot } from "../../../src/presentation/camp/road/roadLand";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { buildingsAt, quietCamp, relic } from "../presentation/camp/campFixtures";
import { campStageOf } from "../support/campStages";
import { handsOffIt } from "../support/handsOn";
import type { Present } from "../support/overlaps";
import { Overlaps } from "../support/overlaps";
import { sceneOfModels } from "../support/sceneOfModels";
import type { Solid } from "../support/solids";
import { DrawnBand, offFloor, solidOf, surfaceOf } from "../support/solids";

const KEEPER = "relic-keeper";
const RELICS = LOOTING_HELL.loot.filter(isRelic).map(({ id }) => id);
const LEVELS = [1, 2];
/** The Reliquary has no more windows than this. */
const MOST = 12;
/** The hollows of both hands are no further than this from a relic that is set in by hand, or from the shaft of the shovel, in metres. */
const IN_HAND = 0.06;
/** How often a relic is looked at on its way from the hands of whoever brings it, in seconds. */
const LOOK = Number(process.env["LOOK"] ?? 0.1);
const ASPECT = 1;
const LIMIT_MS = 300_000;

/** Which window a relic goes into is up to how many the band has, so it is luck whether a battle's scene shows the one with too little room. */
describe("setting any relic into any window", () => {
  it("takes it through nothing on the way in, and it, or the shovel it lies on, out of nobody's hands", { timeout: LIMIT_MS }, async () => {
    const warband = LOOTING_HELL.warbandTypes[0]!;
    const setUp = sceneOfModels(onTestFinished);
    const { stage, look, plan, improvements, things: thingsThere, drawn: allDrawn } = campStageOf(warband.id, setUp);
    const { band: crowd, models, relics } = stage;
    const drawn = new DrawnBand(setUp.library);
    /** What each thing is, by the first mesh it is drawn of, as most of them stay. */
    const solids = new Map<unknown, Solid>();
    const thingOf = (name: string, meshes: readonly AbstractMesh[]): Present => {
      const body = solids.get(meshes[0]) ?? solidOf(surfaceOf(meshes));
      solids.set(meshes[0], body);
      return { name, body };
    };
    const overlaps = new Overlaps();
    const windows = new Map<number, number>();
    const [ways, borne] = [new Set<string>(), borneAs(look)];
    await drawn.load([borne.peel, borne.peelBoard]);
    for (const level of LEVELS) {
      for (let place = 0; place < MOST; place += 1) {
        for (const lootId of RELICS) {
          const buildings = buildingsAt(improvements, level).map((one) => (one.id === "reliquary" ? { ...one, relics: [...Array.from({ length: place }, (_, index) => RELICS[index % RELICS.length]!), lootId].map(relic) } : one));
          stage.build(buildings);
          stage.settle(quietCamp({ buildings, band: [] }), false);
          await allDrawn();
          const window = relics.windowOf(lootId);
          if (window === null || window === "not yet") continue;
          windows.set(level, place + 1);
          const figure = bringingHome(look.figureOf({ villagerId: KEEPER })!, look.relicModel(lootId)!);
          await drawn.load(figure.held);
          await expect.poll(() => {
            stage.update(0, ASPECT, true);
            return crowd.hasReady(figure, [...RelicOnItsWay.moves, ...WAYS_IN.flatMap(({ clip, goes }) => [clip, goes.stands.clip, goes.walk])]) && stage["paths"].measure() === null;
          }).toBe(true);
          stage["figures"].load(new Map([[KEEPER, { inArms: { model: look.relicModel(lootId)!, isShown: true }, pack: null }]]));
          const lookForWay = () => wayInto(window, (places, pose) => stage["goings"].firstClear(KEEPER, places, pose, "hands"));
          await expect.poll(lookForWay).not.toBe("not yet");
          const wayIn = lookForWay();
          if (wayIn === null || wayIn === "not yet") throw new Error(`There is no way into window ${place + 1} of level ${level}`);
          const { stands, setting } = wayIn;
          const things = [...thingsThere()].flatMap(([name, meshes]) => (models.isShown(name) && /reliquary/.test(name) && !name.startsWith("shovel") && name !== `relic reliquary ${place}` ? [thingOf(name, meshes)] : []));
          for (let now = 0;; now += LOOK) {
            const doing = settingInAt(setting, window, now);
            if (now > setting.takes || (!doing.setIn && !doing.reaches)) break;
            crowd.show([{ id: KEEPER, figure, ...castAs({ ...stands, ...doing }, (at) => groundUnderfoot(plan, at)) }]);
            crowd.update(0);
            const [when, which] = [`${now.toFixed(1)} s into "${setting.clip}"`, `${lootId} on its way into window ${place + 1} of level ${level}`];
            ways.add(setting.clip);
            expect(handsOffIt(drawn, crowd.poses[0]!, borne), `${when}, ${which}`).toBeLessThan(IN_HAND);
            const { held } = drawn.now(crowd)[0]!;
            const isOverEdge = doing.setIn ? doing.setIn.juts > 0 : false;
            // Set in by hand it stands on the floor of its window from then on; the shovel's board lies there too, and is drawn out over it.
            if (doing.reaches || doing.setIn!.share < 1) overlaps.look(when, [{ name: which, body: doing.reaches && !isOverEdge ? offFloor(held, window.height) : held }], things);
          }
        }
      }
    }
    expect(overlaps.all).toEqual([]);
    expect([...windows.values()]).toEqual([4, 8]);
    expect(ways.size).toBe(WAYS_IN.length);
  });
});
