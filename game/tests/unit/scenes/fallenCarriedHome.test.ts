import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NullEngine, Scene } from "@babylonjs/core";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { campLooks } from "../../../src/composition/campLooks";
import { homeForWarband } from "../../../src/domain/model/home";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { CampStage } from "../../../src/presentation/camp/babylon/campStage";
import type { PersonsPlace } from "../../../src/presentation/camp/babylon/campStage";
import type { CampSceneModel } from "../../../src/presentation/camp/campScene";
import type { Litter } from "../../../src/presentation/camp/onFoot/carrying";
import { CEMETERY_GATE } from "../../../src/presentation/camp/road/cemetery";
import { wayOf } from "../../../src/presentation/camp/road/ground";
import type { GroundPoint } from "../../../src/presentation/camp/road/ground";
import { deckAt, inStream, layRoad } from "../../../src/presentation/camp/road/roadPlan";
import { Whereabouts } from "../../../src/presentation/camp/road/whereabouts";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { building, fighter } from "../presentation/camp/campFixtures";
import { arrived } from "../support/arrived";
import type { Solid } from "../support/campSolids";
import { solidsOf, solidsOfBody } from "../support/campSolids";
import { Slides } from "../support/slides";

const PUBLIC = join(import.meta.dirname, "../../../public");
const BAND = 13;
/** So many are brought home at once, at most. */
const AT_ONCE = 6;
/** Each of these takes up to half a minute; on a busy machine that measures coverage too, two or three times as long. */
const LIMIT_MS = 150_000;
/** Graves near the cemetery's gate and far from it, in the first yard's corners and in the next yards: so many have died, and so many of them only now. */
const GRAVES = [{ dead: 17, fell: 4 }, { dead: 36, fell: 1 }] as const;
/** The wounded, as the camp grows: so many lie hurt, and so many of them only now, by how far its buildings are up. */
const HURT = [{ level: 1, hurt: 4, brought: 4 }, { level: 1, hurt: 8, brought: AT_ONCE }, { level: 0, hurt: 4, brought: 4 }, { level: 2, hurt: 4, brought: 4 }] as const;
/** Further back on the road than this, nobody is seen, in metres. */
const OUT_OF_SIGHT = -30;
/** How often the camp is looked at, in seconds, and for how long at most. */
const LOOK = 0.2;
const LONG = 700;
/** Whoever carries goes at least so far, all of them together, in metres. */
const GO_FAR = 20;
/** The body of a bearer is this wide to either side, and a stretcher's poles, and it is so long either way, in metres. */
const BODY = 0.2;
const LITTER = { wide: 0.32, long: [-1, -0.5, 0, 0.5, 1] } as const;
const NEAR = 0.05;
/** Whoever stands further than this from a stretcher's middle has nothing of themselves in its way, in metres, and one of its bearers who has gone so far from where it was set down is about their own business again. */
const REACH = 2.5;
/** Somebody drawn this near to where somebody is, is them, in metres. */
const HERE = 0.05;
/** What isn't looked at here: how things are drawn. */
const DRAWING = Object.fromEntries(["spotlight", "ring", "stand", "openGround", "still", "paper", "stir", "strike", "update"].map((does) => [does, () => undefined]));
const DRESS = { footSpot: null, fighters: { body: () => undefined, held: () => undefined, moves: () => undefined } };

let engine: NullEngine;
let scene: Scene;
let library: ModelLibrary;

beforeAll(() => {
  engine = new NullEngine();
  scene = new Scene(engine);
  library = new ModelLibrary(scene, (url) => Promise.resolve(new Uint8Array(readFileSync(join(PUBLIC, url)))));
});
afterAll(() => {
  scene.dispose();
  engine.dispose();
});

const isGrave = (mesh: string) => mesh.includes("grave");
const edgesOf = ({ at }: Litter) => {
  const [ahead, left] = [wayOf(at.turn), wayOf(at.turn + 90)];
  return LITTER.long.flatMap((far) => [-LITTER.wide, LITTER.wide].map((aside) => ({ x: at.x + ahead.x * far + left.x * aside, z: at.z + ahead.z * far + left.z * aside })));
};

/** Brings a warband home from a battle all of it went to, and says what the fallen and whoever carries them walked into. */
function homecomingOf(warband: (typeof LOOTING_HELL.warbandTypes)[number]) {
  const looks = campLooks().lookFor(warband.id);
  // One figure for all, as each is made ready on its own.
  const { id: recruitId } = warband.recruits[1]!;
  const figure = looks.figureOf(fighter("any", { recruitId }));
  const look = { ...looks, figureOf: () => figure };
  const improvements = homeForWarband(LOOTING_HELL.home, warband.id).improvements;
  const plan = layRoad(improvements.map(({ id }) => ({ id, heals: Boolean(look.lifeAt(id).beds) })));
  const walkedInto = new Set<string>();
  const slidOver = new Set<string>();
  const carriers = new Set<string>();

  /** Brings home the last ones hurt and the last who fell of so many dead, the leader fit unless `everybody` has been hurt since before; says how many that is. It goes on until all of them are, and the camp is as it should be then. */
  const bringHome = async ({ level, hurt = 0, dead = 0, fell = 1, everybody = false }: { readonly level: number; readonly hurt?: number; readonly dead?: number; readonly fell?: number; readonly everybody?: boolean }, isAsItShould: (stage: CampStage) => boolean = () => true): Promise<number> => {
    carriers.clear();
    const model: CampSceneModel = {
      buildings: improvements.map(({ id }) => building(id, level)),
      band: Array.from({ length: BAND }, (_, index) => fighter(`f${index}`, { recruitId, leader: index === 0, recovering: everybody || (index > 0 && index <= hurt) })),
      dead: Array.from({ length: dead }, (_, index) => fighter(`d${index}`, { recruitId })),
      lastBattle: { number: 1, team: [...Array.from({ length: BAND }, (_, index) => `f${index}`), ...Array.from({ length: fell }, (_, index) => `d${dead - 1 - index}`)] },
      missions: [],
      selected: null,
    };
    const ids = (those: readonly { readonly id: string }[]) => new Set(those.map(({ id }) => id));
    const before = { buildings: new Map(), seen: { battles: 0, fallen: { hurt: ids(everybody ? model.band : model.band.slice(0, Math.max(0, hurt + 1 - AT_ONCE))), dead: ids(model.dead.slice(0, Math.max(0, dead - fell))) } } };
    const slides = new Slides();
    const stage = new CampStage(scene, plan, look, library, () => ({ ...DRAWING, ...DRESS }) as never, new Whereabouts(before), { changed: () => undefined, rested: () => undefined, hear: () => undefined, clear: () => ({ right: 0, up: 0, wide: 1, high: 1 }), still: () => false });
    const shown = vi.spyOn(stage.band, "show");
    stage.build(model.buildings);
    stage.settle(model, false);
    stage.bury(look);
    const brought = [...model.dead, ...model.band].filter(({ id }) => stage.isCarried(id));
    const isLoading = async () => {
      await arrived(library);
      stage.update(0, 1, false);
      return stage.loading;
    };
    await expect.poll(isLoading, { interval: 1 }).toBe(false);
    const near = solidsOf(stage, plan, (name) => !isGrave(name));
    // Earth is thrown back into the open ones before anybody else is carried in.
    const inCemetery = new Set<string | null>();
    let nearGraves = near;
    const lookAt = (what: string, { x, z }: GroundPoint, wide: number, others: readonly Solid[]) => {
      const hit = inStream({ x, z }) > 0.5 && deckAt(plan, { x, z }) === null ? "the stream" : [...near(x, z), ...nearGraves(x, z), ...others].find((solid) => Math.hypot(solid.x - x, solid.z - z) < wide)?.of;
      if (hit) walkedInto.add(`${what} into ${hit} at ${x.toFixed(0)}, ${z.toFixed(0)}`);
    };
    for (let now = 0; now < LONG && (brought.some(({ id }) => stage.isCarried(id)) || !isAsItShould(stage)); now += LOOK) {
      // The moves of whoever carries are made ready meanwhile.
      await arrived(library);
      shown.mockClear();
      stage.update(LOOK, 1, true);
      const [cast = [], litters = []] = shown.mock.lastCall ?? [];
      const carried = new Set(litters.map(({ carries }) => carries));
      slides.look(`after ${now.toFixed(1)} s`, stage.band, cast.filter(({ id }) => !carried.has(id)));
      for (const litter of litters) {
        for (const bearer of [litter.front, litter.rear]) carriers.add(bearer);
        if (litter.at.x < CEMETERY_GATE.x && !inCemetery.has(litter.carries)) {
          inCemetery.add(litter.carries);
          nearGraves = solidsOf(stage, plan, isGrave);
        }
        const isOfIt = ({ id }: PersonsPlace) => id === litter.front || id === litter.rear;
        const others = stage.band.poses.flatMap((pose) => {
          const at = pose.placement.getTranslation();
          if (Math.hypot(at.x - litter.at.x, at.z - litter.at.z) > REACH) return [];
          const who = stage.places.find(({ ground }) => Math.hypot(ground.x - at.x, ground.z - at.z) < HERE);
          return !who || isOfIt(who) || who.id === litter.carries ? [] : solidsOfBody(pose, who.id);
        });
        for (const { ground } of stage.places.filter((place) => isOfIt(place) && Math.hypot(place.ground.x - litter.at.x, place.ground.z - litter.at.z) < REACH)) lookAt(`${litter.carries}'s bearer`, ground, BODY, others);
        if (litter.held === 1) { for (const edge of edgesOf(litter)) lookAt(`${litter.carries}'s stretcher`, edge, NEAR, others); }
      }
    }
    expect(brought.filter(({ id }) => stage.isCarried(id))).toEqual([]);
    expect(isAsItShould(stage)).toBe(true);
    for (const slid of slides.all) slidOver.add(slid);
    expect(slides.metres).toBeGreaterThan(GO_FAR);
    return brought.length;
  };

  return { bringHome, carriers, walkedInto, slidOver, look };
}

describe("bringing the fallen home", () => {
  describe.each(LOOTING_HELL.warbandTypes)("the wounded of $id", (warband) => {
    it.each(HURT)("are $brought of $hurt, taken to their beds through nothing that stands there, on foot, in a camp of level $level", { timeout: LIMIT_MS }, async ({ level, hurt, brought }) => {
      const { bringHome, carriers, walkedInto, slidOver, look } = homecomingOf(warband);
      expect(await bringHome({ level, hurt })).toBe(brought);
      // The band carries its own as long as enough of them are on their feet.
      expect([...carriers].some((id) => look.villager(id))).toBe(brought * 2 > BAND - hurt);
      expect([...walkedInto]).toEqual([]);
      expect([...slidOver]).toEqual([]);
    });
  });

  // Every warband's cemetery is the same.
  it.each(GRAVES)("takes $fell of $dead dead to their graves through nothing that stands there", { timeout: LIMIT_MS }, async (graves) => {
    const { bringHome, walkedInto, slidOver } = homecomingOf(LOOTING_HELL.warbandTypes[0]!);
    expect(await bringHome({ level: 1, ...graves })).toBe(graves.fell);
    expect([...walkedInto]).toEqual([]);
    expect([...slidOver]).toEqual([]);
  });

  it("has villagers carry all at once with nobody of the band on their feet, some of whom come from elsewhere and leave again", { timeout: 2 * LIMIT_MS }, async () => {
    const { bringHome, carriers, walkedInto, slidOver, look } = homecomingOf(LOOTING_HELL.warbandTypes[0]!);
    const isFromElsewhere = (id: string) => !look.gathering.villagers.some(({ villager }) => villager === id);
    expect(await bringHome({ level: 0, dead: AT_ONCE, fell: AT_ONCE, everybody: true }, (stage) => stage.places.filter(({ id }) => carriers.has(id) && isFromElsewhere(id)).every(({ ground }) => ground.z < OUT_OF_SIGHT))).toBe(AT_ONCE);
    expect(carriers.size).toBe(2 * AT_ONCE);
    expect([...carriers].every((id) => look.villager(id)?.lendsAHand)).toBe(true);
    expect([...carriers].some(isFromElsewhere)).toBe(true);
    expect([...walkedInto]).toEqual([]);
    expect([...slidOver]).toEqual([]);
  });
});
