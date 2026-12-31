import { afterAll, describe, expect, it } from "vitest";
import { campLooks } from "../../../src/composition/campLooks";
import { homeForWarband } from "../../../src/domain/model/home";
import type { Litter } from "../../../src/presentation/camp/onFoot/stretcher";
import type { Likeness } from "../../../src/presentation/camp/road/campLook";
import { CEMETERY_GATE } from "../../../src/presentation/camp/road/cemetery";
import type { GroundPoint } from "../../../src/presentation/camp/road/ground";
import { wayOf } from "../../../src/presentation/camp/road/ground";
import { deckAt, inStream } from "../../../src/presentation/camp/road/roadPlan";
import { CampStage } from "../../../src/presentation/camp/stage/campStage";
import type { PersonsPlace } from "../../../src/presentation/camp/stage/people";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { building, fighter, whoIsIn } from "../presentation/camp/campFixtures";
import { arrived } from "../support/arrived";
import type { Solid } from "../support/campSolids";
import { solidsOf, solidsOfBody } from "../support/campSolids";
import { campStageOf } from "../support/campStages";
import { sceneCamp } from "../support/sceneCamp";
import { sceneOfModels } from "../support/sceneOfModels";
import { Slides } from "../support/slides";
import { PLAYED_WARBANDS, playedWarband } from "../support/warbands";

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

const { scene, library } = sceneOfModels(afterAll);

const isGrave = (mesh: string) => mesh.includes("grave");
const edgesOf = ({ at }: Litter) => {
  const [ahead, left] = [wayOf(at.turn), wayOf(at.turn + 90)];
  return LITTER.long.flatMap((far) => [-LITTER.wide, LITTER.wide].map((aside) => ({ x: at.x + ahead.x * far + left.x * aside, z: at.z + ahead.z * far + left.z * aside })));
};

/** Brings a warband home from a battle that all who were well went to, and says what the fallen and whoever carries them walked into. */
function homecomingOf(warband: (typeof PLAYED_WARBANDS)[number]) {
  const looks = campLooks().lookFor(warband.id);
  // One figure for all, as each is made ready on its own, but for the dog, who has moves that no person has.
  const { id: recruitId } = warband.recruits[1]!;
  const figure = looks.figureOf(fighter("any", { recruitId }));
  const figureOf = (one: Likeness) => (whoIsIn(one) === "stray" ? looks.figureOf(one) : figure);
  const { improvements } = homeForWarband(LOOTING_HELL.home, warband.id);
  const walkedInto = new Set<string>();
  const slidOver = new Set<string>();
  const carriers = new Set<string>();

  /** Brings home the last ones hurt and the last who fell of so many dead, the leader fit unless `everybody` has been hurt since before; says how many that is. It goes on until all of them are, and the camp is as it should be then. */
  const bringHome = async ({ level, hurt = 0, dead = 0, fell = 1, everybody = false }: { readonly level: number; readonly hurt?: number; readonly dead?: number; readonly fell?: number; readonly everybody?: boolean }, isAsItShould: (stage: CampStage) => boolean = () => true): Promise<number> => {
    carriers.clear();
    const ids = (those: readonly { readonly id: string }[]) => those.map(({ id }) => id);
    const camp = {
      buildings: improvements.map(({ id }) => building(id, level)),
      band: Array.from({ length: BAND }, (_, index) => fighter(`f${index}`, { recruitId, leader: index === 0, recovering: everybody || (index > 0 && index <= hurt) })),
      dead: Array.from({ length: dead }, (_, index) => fighter(`d${index}`, { recruitId })),
    };
    const seen = { hurt: ids(everybody ? camp.band : camp.band.slice(1, Math.max(1, hurt + 1 - AT_ONCE))), dead: ids(camp.dead.slice(0, Math.max(0, dead - fell))) };
    const team = ids([...camp.band, ...camp.dead]).filter((id) => !seen.hurt.includes(id) && !seen.dead.includes(id));
    const model = sceneCamp({ ...camp, lastBattle: { id: "b1", team, relic: null, haul: null } });
    const slides = new Slides();
    const { stage, plan, cast, litters, shown, drawn } = campStageOf(warband.id, { scene, library }, { still: () => false, seen, figureOf });
    stage.build(model.buildings);
    stage.settle(model, false);
    stage.bury();
    const brought = [...model.dead, ...model.band].filter(({ id }) => stage.isCarried(id));
    await drawn(false);
    const near = solidsOf(shown(), plan, (name) => !isGrave(name));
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
      stage.update(LOOK, 1, true);
      const carried = new Set(litters().map(({ carries }) => carries));
      slides.look(`after ${now.toFixed(1)} s`, stage.band, cast().filter(({ id }) => !carried.has(id)));
      for (const litter of litters()) {
        for (const bearer of [litter.front, litter.rear]) carriers.add(bearer);
        if (litter.at.x < CEMETERY_GATE.x && !inCemetery.has(litter.carries)) {
          inCemetery.add(litter.carries);
          nearGraves = solidsOf(shown(), plan, isGrave);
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

  return { bringHome, carriers, walkedInto, slidOver, looks };
}

describe("bringing the fallen home", () => {
  describe.each(PLAYED_WARBANDS)("the wounded of $id", (warband) => {
    it.each(HURT)("are $brought of $hurt, taken to their beds through nothing that stands there, on foot, in a camp of level $level", { timeout: LIMIT_MS }, async ({ level, hurt, brought }) => {
      const { bringHome, carriers, walkedInto, slidOver, looks } = homecomingOf(warband);
      expect(await bringHome({ level, hurt })).toBe(brought);
      // The band carries its own as long as enough of them are on their feet.
      expect([...carriers].some((id) => looks.villager(id))).toBe(brought * 2 > BAND - hurt);
      expect([...walkedInto]).toEqual([]);
      expect([...slidOver]).toEqual([]);
    });
  });

  // Every warband's cemetery is the same.
  it.each(GRAVES)("takes $fell of $dead dead to their graves through nothing that stands there", { timeout: LIMIT_MS }, async (graves) => {
    const { bringHome, walkedInto, slidOver } = homecomingOf(playedWarband(0));
    expect(await bringHome({ level: 1, ...graves })).toBe(graves.fell);
    expect([...walkedInto]).toEqual([]);
    expect([...slidOver]).toEqual([]);
  });

  it("has villagers carry all at once with nobody of the band on their feet, some of whom come from elsewhere and leave again", { timeout: 2 * LIMIT_MS }, async () => {
    const { bringHome, carriers, walkedInto, slidOver, looks } = homecomingOf(playedWarband(0));
    const isFromElsewhere = (id: string) => !looks.gathering.villagers.some(({ villager }) => villager === id);
    expect(await bringHome({ level: 0, dead: AT_ONCE, fell: AT_ONCE, everybody: true }, (stage) => stage.places.filter(({ id }) => carriers.has(id) && isFromElsewhere(id)).every(({ ground }) => ground.z < OUT_OF_SIGHT))).toBe(AT_ONCE);
    expect(carriers.size).toBe(2 * AT_ONCE);
    expect([...carriers].every((id) => looks.villager(id)?.lendsAHand)).toBe(true);
    expect([...carriers].some(isFromElsewhere)).toBe(true);
    expect([...walkedInto]).toEqual([]);
    expect([...slidOver]).toEqual([]);
  });
});
