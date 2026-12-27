import { Vector3 } from "@babylonjs/core";
import { describe, expect, it, onTestFinished } from "vitest";
import { TRIAL_FIGURES } from "../../../src/composition/trialFigures";
import { fitMatrix, heldModelOf } from "../../../src/presentation/battle/babylon/heldModel";
import type { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import type { CampPose } from "../../../src/presentation/camp/babylon/band/campPose";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { buildingsAt, fighter, quietCamp } from "../presentation/camp/campFixtures";
import { isAtWork } from "../support/atWork";
import { atEachStop, campStageOf } from "../support/campStages";
import { NearFaces } from "../support/nearFaces";
import { sceneOfModels } from "../support/sceneOfModels";

const LEVELS = [1, 2, 3];
/** The longest job takes less than this, in seconds, and is looked at so often. */
const ROUND = 6.4;
const LOOKS_A_SECOND = 5;
/** What somebody works at is this near to their chest, in metres. */
const CHEST = new Vector3(0, 0.9, 0);
const REACH = 1.7;
const HANDS = ["socket_hand_r", "socket_hand_l"] as const;
/** A hand is on something whose face is this near to its middle, and a blade in it, in metres. */
const TOUCHES = 0.09;
const CUTS = 0.03;
/** How much of the time a hand is on the work, at least: whoever rummages lifts something out and looks at it. */
const MOSTLY = 0.6;
const NOW_AND_THEN = 0.25;
/** A tool's far end is what lies this near to its lowest point; it keeps so far from a vessel's wall. In metres. */
const END = 0.03;
const CLEAR = 0.05;

/** The corners of what somebody holds, as they are now. */
async function cornersHeld({ held, body, row, placement }: CampPose, library: ModelLibrary): Promise<readonly Vector3[]> {
  const corners = await Promise.all(held.map(async (part) => {
    const model = heldModelOf(await library.get(part.model), () => undefined);
    const inHand = fitMatrix(part, model.length).multiply(body.rows.socketOf(body.rows.read(row), part.bone)!).multiply(placement);
    return model.corners.map((corner) => Vector3.TransformCoordinates(corner, inHand));
  }));
  return corners.flat();
}

/** Somebody at a moment of their work: which hands are on something, whether what they hold cuts into something, and how far the walls round its far end are. */
interface Moment {
  readonly hands: readonly boolean[];
  readonly cuts: boolean;
  readonly walls: readonly number[];
}

async function momentOf(pose: CampPose, clip: string, things: NearFaces, library: ModelLibrary): Promise<Moment> {
  const { body, row, placement } = pose;
  const hands = HANDS.map((bone) => things.awayFrom(Vector3.TransformCoordinates(Vector3.Zero(), body.rows.socketOf(body.rows.read(row), bone)!.multiply(placement))) < TOUCHES);
  const held = clip in TOOLS ? await cornersHeld(pose, library) : [];
  const lowest = Math.min(...held.map(({ y }) => y));
  const end = held.filter(({ y }) => y < lowest + END);
  return {
    hands,
    cuts: clip === "saw" && held.some((corner) => things.awayFrom(corner) < CUTS),
    walls: clip === "stir" ? things.wallsRound(end.reduce((sum, corner) => sum.add(corner), Vector3.Zero()).scale(1 / end.length)) : [],
  };
}

/** What is asked of whoever does it with a tool: the saw in what the left hand holds down, the ladle inside the vessel, with its walls all round, the whole time. */
const TOOLS: Readonly<Record<string, (moments: readonly Moment[]) => boolean>> = {
  saw: (moments) => often(moments, ({ cuts }) => cuts) > NOW_AND_THEN && often(moments, ({ hands: [, left] }) => left!) > MOSTLY,
  stir: (moments) => moments.every(({ walls }) => walls.every((away) => away > CLEAR && away < REACH)),
};
/** Whoever works with bare hands has each of them on something at times, and one or the other for longer. */
const byHand = (share: number) => (moments: readonly Moment[]): boolean => HANDS.every((_, hand) => moments.some(({ hands }) => hands[hand])) && often(moments, ({ hands }) => hands.includes(true)) > share;
const often = (moments: readonly Moment[], is: (moment: Moment) => boolean): number => moments.filter(is).length / moments.length;
const isDone = (clip: string, moments: readonly Moment[]): boolean => (TOOLS[clip] ?? byHand(clip === "rummage" ? NOW_AND_THEN : MOSTLY))(moments);

const LOOKS = (["smooth", "pixel"] as const).flatMap((figures) => LOOTING_HELL.warbandTypes.map(({ id }) => ({ figures, id })));

// Whoever hammers is watched by blowsLandOnTheAnvil.test.ts.
describe("whoever works at a thing in the camp", () => {
  it.each(LOOKS)("has their hands on it, or their tool in it: $id, $figures figures, its buildings at every level", async ({ figures, id: warbandId }) => {
    const setUp = sceneOfModels(onTestFinished);
    const { stage, improvements, whereabouts, cast, drawn } = campStageOf(warbandId, setUp, { figures: TRIAL_FIGURES[figures] });
    const { band: crowd, models } = stage;
    const seen = new Set<string>();
    const isNew = (place: string): boolean => seen.size < seen.add(place).size;
    const besideTheirWork: string[] = [];
    for (const level of LEVELS) {
      const buildings = buildingsAt(improvements, level);
      stage.build(buildings);
      const settled = async () => {
        stage.settle(quietCamp({ buildings, band: [fighter("leader", { leader: true })] }), false);
        await drawn();
      };
      await settled();
      const things = models.names.flatMap((name) => models.meshesOf(name) ?? []);
      await atEachStop(whereabouts, settled, async (_, isLookedAt) => {
        const busy = cast().filter(({ id, x, z, pose: { clip } }) => isLookedAt(id) && isAtWork(clip) && clip !== "hammer" && isNew(`${id} ${x} ${z}`));
        crowd.show(busy.map((one) => ({ ...one, flows: false })));
        crowd.update(0);
        const near = crowd.poses.map(({ placement }) => new NearFaces(things, placement.getTranslation().add(CHEST), REACH));
        const moments = busy.map((): Moment[] => []);
        for (let look = 0; look < ROUND * LOOKS_A_SECOND; look += 1) {
          crowd.update(1 / LOOKS_A_SECOND);
          for (const [index, pose] of crowd.poses.entries()) moments[index]!.push(await momentOf(pose, busy[index]!.pose.clip, near[index]!, setUp.library));
        }
        besideTheirWork.push(...busy.filter(({ pose }, index) => !isDone(pose.clip, moments[index]!)).map(({ id, pose, x, z }) => `${id}, ${pose.clip}, at ${x.toFixed(2)}, ${z.toFixed(2)}, level ${level}`));
      });
    }
    expect(seen.size).toBeGreaterThan(LEVELS.length);
    expect(besideTheirWork).toEqual([]);
  });
});
