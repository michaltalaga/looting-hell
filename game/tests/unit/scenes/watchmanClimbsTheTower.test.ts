import { describe, expect, it, onTestFinished, vi } from "vitest";
import { highUp } from "../../../src/presentation/camp/onFoot/ladders";
import type { FigureSource } from "../../../src/presentation/battle/figureSource";
import type { CastMember } from "../../../src/presentation/camp/people/cast";
import { Construction } from "../../../src/presentation/camp/raising/construction";
import type { GroundPoint } from "../../../src/presentation/camp/road/ground";
import { POSES } from "../../../src/presentation/camp/road/poses";
import { Vector3 } from "../../../src/presentation/space/vector3";
import { building, fighter, quietCamp } from "../presentation/camp/campFixtures";
import { arrived } from "../support/arrived";
import { campStageOf } from "../support/campStages";
import { CampWatch } from "../support/campWatch";
import { FIGURES_DRAWN } from "../support/dressedFighters";
import { NearFaces } from "../support/nearFaces";
import { sceneOfModels } from "../support/sceneOfModels";
import { DrawnBand } from "../support/solids";

const [TOWER, WATCHMAN] = ["bell-of-alarms", "watchman"];
/** Which of his places is up there, and the next one after it. */
const [LOOKS_OUT, NEXT] = [1, 2];
/** How often he is looked at, and how long he is given to get to a place at most, in seconds. */
const LOOK = Number(process.env["LOOK"] ?? 0.2);
const LONG = 60;
/** Whoever is this near to where they are bound, and moves no more, is there, in metres. */
const THERE = 0.1;
const [HANDS, FEET] = [["socket_hand_l", "socket_hand_r"], ["ball_l", "ball_r"]] as const;
/** A hand is on something whose face is this near to its middle, and a foot on something this near to its ball, in metres. */
const [HOLDS, STANDS_ON] = [0.09, 0.05];
/** Up to so high he has a foot on the ground, in metres. */
const OFF_THE_GROUND = 0.35;
/** Of somebody on a ladder, everything they could touch it with is this near to their chest, in metres. */
const CHEST = new Vector3(0, 0.9, 0);
const REACH = 1.6;

/** A camp with nothing but his tower, at this level, and how to have it otherwise from now on. */
async function campWithTower(level: number, figures: FigureSource) {
  const setUp = sceneOfModels(onTestFinished);
  const { library } = setUp;
  const { stage, plan, look, whereabouts, cast, things, drawn } = campStageOf("mad-megs-mob", setUp, { still: () => false, figures });
  const settle = async (now: number, isLookedAt: boolean) => {
    const camp = quietCamp({ buildings: [building(TOWER, now)], band: [fighter("f0", { leader: true })] });
    stage.build(camp.buildings);
    const bound = stage.settle(camp, isLookedAt);
    await drawn();
    return bound;
  };
  await settle(level, false);
  const watch = new CampWatch({ stage, things }, plan, look, new DrawnBand(library));
  await watch.takeIn(cast().map(({ figure }) => figure));

  /** Has the camp go on until he is where he is bound, and says how he was at every look. */
  const goesOn = async (to: GroundPoint, look: (him: CastMember, now: number) => void): Promise<CastMember> => {
    let him: CastMember | undefined;
    let isThere = false;
    for (let now = 0; now < LONG && !isThere; now += LOOK) {
      isThere = him !== undefined && Math.hypot(him.x - to.x, him.z - to.z) < THERE && !stage.walkers.some(({ id }) => id === WATCHMAN);
      await arrived(library);
      stage.update(LOOK, 1, true);
      him = cast().find(({ id }) => id === WATCHMAN)!;
      look(him, now);
    }
    return him!;
  };
  /** Has him go to that place of his, while nothing is built. */
  const goesTo = async (stop: number, look: (him: CastMember, now: number) => void): Promise<CastMember> => {
    whereabouts.rounds.set(WATCHMAN, stop);
    return goesOn((await settle(level, true)).get(WATCHMAN)!, look);
  };
  return { stage, watch, cast, things, settle, goesOn, goesTo };
}

const CASES = [1, 2].flatMap((level) => FIGURES_DRAWN.map(([look, figures]) => ({ level, look, figures })));

describe("the Watchman and his tower", () => {
  it.each(CASES)("he climbs it to look out, holding on to its ladder, and comes down again, through nothing: level $level, $look figures", { timeout: 200_000 }, async ({ level, figures }) => {
    const { stage, watch, cast, things, goesTo } = await campWithTower(level, figures);
    const tower = [...things()].flatMap(([name, meshes]) => (name.includes(TOWER) ? meshes : []));
    /** How far his hands or feet are from the nearest thing of the tower. */
    const awayFrom = (near: NearFaces, bones: readonly string[]) => bones.map((bone) => near.awayFrom(stage.band.jointOf(WATCHMAN, bone)!));
    const isOnIt = (near: NearFaces) => awayFrom(near, HANDS).every((away) => away < HOLDS) && awayFrom(near, FEET).some((away) => away < STANDS_ON);
    const slips: string[] = [];
    let climbs = 0;
    const lookOnTheWay = (to: string) => (him: CastMember, now: number) => {
      const when = `${to}, after ${now.toFixed(1)} s`;
      watch.look(when, cast(), [WATCHMAN]);
      if (him.pose.clip !== "climb" || him.pose.raised < OFF_THE_GROUND) return;
      climbs += 1;
      if (!isOnIt(new NearFaces(tower, new Vector3(him.x, him.height + him.pose.raised, him.z).add(CHEST), REACH))) slips.push(when);
    };

    const { pose, loft } = await goesTo(LOOKS_OUT, lookOnTheWay("up"));
    expect([pose.clip, pose.raised]).toEqual([POSES["keep-watch"].clip, highUp(loft!)]);
    expect(climbs).toBeGreaterThan(0);
    climbs = 0;
    const below = await goesTo(NEXT, lookOnTheWay("down"));
    expect([below.loft, below.pose.raised]).toEqual([undefined, 0]);
    expect(climbs).toBeGreaterThan(0);
    expect({ slips, overlaps: watch.overlaps.all, slides: watch.slides.all }).toEqual({ slips: [], overlaps: [], slides: [] });
  });

  it("he comes down first when it is to be built on, and the work waits for him", { timeout: 200_000 }, async () => {
    const { settle, goesOn, goesTo } = await campWithTower(1, FIGURES_DRAWN[0]![1]);
    await goesTo(LOOKS_OUT, () => undefined);
    const work = vi.spyOn(Construction.prototype, "update");
    onTestFinished(() => work.mockRestore());
    let isUp = false;
    const below = await goesOn((await settle(2, true)).get(WATCHMAN)!, ({ loft }) => {
      isUp ||= loft !== undefined;
      if (loft) expect(work).not.toHaveBeenCalled();
    });
    expect(isUp).toBe(true);
    expect(below.loft).toBeUndefined();
    expect(work).toHaveBeenCalled();
  });
});
