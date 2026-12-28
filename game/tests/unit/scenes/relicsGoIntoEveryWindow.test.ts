import { describe, expect, it, onTestFinished } from "vitest";
import { castAs } from "../../../src/presentation/camp/babylon/band/cast";
import { groundUnderfoot } from "../../../src/presentation/camp/babylon/roadLand";
import { RelicOnItsWay } from "../../../src/presentation/camp/onFoot/home/relicOnItsWay";
import { settingInAt, SETTINGS, wayInto } from "../../../src/presentation/camp/onFoot/home/relicWindow";
import { OFFERED_UP } from "../../../src/presentation/camp/onFoot/home/settingIn";
import { bringingHome } from "../../../src/presentation/camp/road/campLook";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { buildingsAt, quietCamp, relic } from "../presentation/camp/campFixtures";
import { campStageOf } from "../support/campStages";
import { handsOffIt } from "../support/handsOn";
import type { Present } from "../support/overlaps";
import { Overlaps } from "../support/overlaps";
import { sceneOfModels } from "../support/sceneOfModels";
import type { Solid } from "../support/solids";
import { DrawnBand, solidOf, surfaceOf } from "../support/solids";

const KEEPER = "relic-keeper";
const RELICS = ["toe-of-st-servatius", "arm-of-st-christopher", "feather-of-gabriel", "coals-of-st-lawrence"];
const LEVELS = [1, 2];
/** The Reliquary has no more windows than this. */
const MOST = 12;
/** The hollows of both hands are no further than this from a relic that is set in by hand, in metres. */
const IN_HAND = 0.06;
/** How often a relic is looked at on its way from the hands of whoever brings it, in seconds. */
const LOOK = 0.1;
const ASPECT = 1;
const LIMIT_MS = 300_000;

/** Which window a relic goes into is up to how many the band has, so it is luck whether a battle's scene shows the one with too little room. */
describe("setting any relic into any window", () => {
  it("takes it through nothing on the way in, and out of nobody's hands who can reach that window", { timeout: LIMIT_MS }, async () => {
    const warband = LOOTING_HELL.warbandTypes[0]!;
    const setUp = sceneOfModels(onTestFinished);
    const { stage, look, plan, improvements, drawn: allDrawn } = campStageOf(warband.id, setUp);
    const { band: crowd, models, relics } = stage;
    const drawn = new DrawnBand(setUp.library);
    const solids = new Map<unknown, Solid>();
    const thingNamed = (name: string): Present => {
      const meshes = models.meshesOf(name) ?? [];
      const body = solids.get(meshes) ?? solidOf(surfaceOf(meshes));
      solids.set(meshes, body);
      return { name, body };
    };
    const overlaps = new Overlaps();
    const windows = new Map<number, number>();
    const byHand = new Set<string>();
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
            return crowd.hasReady(figure, [...RelicOnItsWay.moves, ...SETTINGS]) && stage["paths"].measure() === null;
          }).toBe(true);
          stage["figures"].bring({ id: KEEPER, model: look.relicModel(lootId)! });
          const lookForWay = () => wayInto(window, (places, { pose, but }) => stage["goings"].firstClear(KEEPER, places, pose, but));
          await expect.poll(lookForWay).not.toBe("not yet");
          const wayIn = lookForWay();
          if (wayIn === null || wayIn === "not yet") throw new Error(`There is no way into window ${place + 1} of level ${level}`);
          const { stands, setting } = wayIn;
          const things = models.names.filter((name) => /reliquary/.test(name) && name !== `relic reliquary ${place}`).map(thingNamed);
          for (let now = 0;; now += LOOK) {
            const doing = settingInAt(setting, window, now);
            if (!doing.setIn) break;
            crowd.show([{ id: KEEPER, figure, ...castAs({ ...stands, ...doing }, (at) => groundUnderfoot(plan, at)) }]);
            crowd.update(0);
            const [when, which] = [`${now.toFixed(1)} s into "${setting.clip}"`, `${lootId} on its way into window ${place + 1} of level ${level}`];
            if (setting !== OFFERED_UP) {
              byHand.add(setting.clip);
              expect(handsOffIt(drawn, crowd.poses[0]!), `${when}, ${which}`).toBeLessThan(IN_HAND);
            }
            // From then on it stands on the floor of its window.
            if (doing.setIn.share < 1) overlaps.look(when, [{ name: which, body: drawn.now(crowd)[0]!.held }], things);
          }
        }
      }
    }
    expect(overlaps.all).toEqual([]);
    expect([...windows.values()]).toEqual([4, 8]);
    expect(byHand.size).toBe(2);
  });
});
