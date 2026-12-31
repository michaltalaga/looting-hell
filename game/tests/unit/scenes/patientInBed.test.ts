import { describe, expect, it, onTestFinished } from "vitest";
import { FIGURE_SETS } from "../../../src/composition/figureSets";
import { jointAt } from "../../../src/presentation/camp/people/campPose";
import { CLINGS } from "../../../src/presentation/camp/onFoot/stretcher";
import { inHands } from "../../../src/presentation/camp/road/campLook";
import type { Pose } from "../../../src/presentation/camp/road/poses";
import { POSES, poseShown } from "../../../src/presentation/camp/road/poses";
import { bodyPointsOf } from "../../../src/presentation/figures/bodyPoints";
import { inThrees } from "../../../src/presentation/space/box";
import { spotIn } from "../../../src/presentation/space/matrix";
import type { Spot } from "../../../src/presentation/space/vector3";
import { Vector3 } from "../../../src/presentation/space/vector3";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { bandOf, buildingsAt, fighter } from "../presentation/camp/campFixtures";
import { arrived } from "../support/arrived";
import { campStageOf } from "../support/campStages";
import { sceneCamp } from "../support/sceneCamp";
import { sceneOfModels } from "../support/sceneOfModels";
import { DrawnBand, shared, solidOf, surfaceOf } from "../support/solids";

const MOB = "mad-megs-mob";
const DEVIL = "devil";
/** So many small cubes in common say that one thing rests on another, not only brushes it. */
const RESTS = 5;
/** How much higher than their hips the head of somebody propped up is, and how far a foot reaches past the end of a bed too short for them, in metres. */
const PROPPED = 0.25;
const PAST_THE_END = 0.1;
/** Their hips are looked at so far to every side, and lie on the bed or sink into its straw by no more than so much, in metres. */
const HIPS_REACH = 0.15;
const LIES_ON_IT = 0.1;
/** They are looked at so often on the way to their bed, in seconds, by a scene that goes on by so much at a time. */
const LOOKED_AT = 0.4;
const STEP = 0.2;
/** So many small cubes in common say that one body brushes another, not that it is in it. */
const BRUSHES = 6;

describe("a devil whom the bearers took for one of the band", () => {
  it.each(Object.entries(FIGURE_SETS))("sleeps in a bed too short, propped up on straw that lies under their back and on the bed, %s", async (_look, figures) => {
    const models = sceneOfModels(onTestFinished);
    const { stage, improvements, things, drawn } = campStageOf(MOB, models, { figures });
    const [leader] = LOOTING_HELL.warbandTypes.find(({ id }) => id === MOB)!.recruits;
    const buildings = buildingsAt(improvements, 0);
    stage.build(buildings);
    stage.settle(sceneCamp({ buildings, band: [...bandOf([leader!], 1), fighter(DEVIL, { recruitId: LOOTING_HELL.mixUp!.foes[0]!, recovering: true })] }), false);
    await drawn();

    const pose = stage.band.poses.find(({ id }) => id === DEVIL)!;
    const inHand = new DrawnBand(models.library);
    await inHand.load(pose.held.map(({ part }) => part));
    const [there] = inHand.now({ poses: [pose] });
    const bed = surfaceOf([...things()].filter(([name]) => name.startsWith("bed ")).flatMap(([, meshes]) => meshes));
    expect(shared(there!.held, there!.body)).toBeGreaterThan(RESTS);
    expect(shared(there!.held, solidOf(bed))).toBeGreaterThan(RESTS);

    const [hips, head, foot] = ["pelvis", "head", "foot_l"].map((bone) => jointAt(pose, bone)!);
    expect(head!.y - hips!.y).toBeGreaterThan(PROPPED);
    const underHips = (points: readonly Spot[]) => points.filter(({ x, z }) => Math.hypot(x - hips!.x, z - hips!.z) < HIPS_REACH).map(({ y }) => y);
    const flesh = inThrees(bodyPointsOf(pose.body, pose.figure.show).as(pose.body.rows.read(pose.row))).map((point) => spotIn(point, pose.placement));
    expect(Math.abs(Math.min(...underHips(flesh)) - Math.max(...underHips(inThrees(bed))))).toBeLessThan(LIES_ON_IT);

    const toFoot = new Vector3(foot!.x - head!.x, 0, foot!.z - head!.z).normalize();
    const past = Vector3.Dot(foot!, toFoot) - Math.max(...inThrees(bed).map((corner) => Vector3.Dot(corner, toFoot)));
    expect(past).toBeGreaterThan(PAST_THE_END);
  });

  // In pixel art alone, as that is what players see: in 3D, hidden the day this was made, his toes sink some centimetres into the forearm of the one behind as they set him down.
  it("is carried there between two who have room for all of somebody so large on their stretcher", async () => {
    const models = sceneOfModels(onTestFinished);
    const { stage, improvements, litters, drawn } = campStageOf(MOB, models, { figures: FIGURE_SETS.pixel, still: () => false, seen: { hurt: [], dead: [] } });
    const { recruits } = LOOTING_HELL.warbandTypes.find(({ id }) => id === MOB)!;
    const buildings = buildingsAt(improvements, 1);
    const band = [...bandOf(recruits, 5), fighter(DEVIL, { recruitId: LOOTING_HELL.mixUp!.foes[0]!, recovering: true })];
    stage.build(buildings);
    stage.settle(sceneCamp({ buildings, band, lastBattle: { id: "b1", team: [DEVIL], relic: null, haul: null } }), false);
    await drawn(false);

    const bodies = new DrawnBand(models.library);
    const into: number[] = [];
    for (let step = 0; stage.isCarried(DEVIL); step += 1) {
      await arrived(models.library);
      stage.update(STEP, 1, true);
      const [litter] = litters();
      if (!litter || step % Math.round(LOOKED_AT / STEP) > 0) continue;
      const poses = [DEVIL, litter.front, litter.rear].flatMap((id) => stage.band.poses.filter((pose) => pose.id === id));
      await bodies.load(poses.flatMap(({ held }) => held.map(({ part }) => part)));
      const [devil, ...bearers] = bodies.now({ poses }).map(({ body }) => body);
      into.push(...bearers.map((bearer) => shared(bearer, devil!)));
    }
    expect(into.length).toBeGreaterThan(0);
    expect(Math.max(...into)).toBeLessThanOrEqual(BRUSHES);
  });

  it.each([CLINGS, POSES.lie.clip])("has straw under their back in a bed and on a stretcher, never on the ground: %s", (clip) => {
    const { look } = campStageOf(MOB, sceneOfModels(onTestFinished));
    const devil = look.figureOf({ recruitId: LOOTING_HELL.mixUp!.foes[0]! })!;
    const [onTheGround, onSomething] = [0, POSES.lie.raised].map((raised): Pose => poseShown({ clip, holds: true, raised }, devil));
    expect(inHands(devil, onTheGround!)).toEqual(devil.held);
    expect(inHands(devil, onSomething!)).not.toEqual(devil.held);
  });

  it("lies there as anybody else of the band does, by the same place and move", () => {
    const { look } = campStageOf(MOB, sceneOfModels(onTestFinished));
    const [devil, usual] = [look.figureOf({ recruitId: LOOTING_HELL.mixUp!.foes[0]! })!, look.figureOf({ recruitId: "rioter" })!];
    expect(devil.instead).toHaveProperty(POSES.lie.clip);
    expect(usual.instead).toBeUndefined();
    expect(LOOTING_HELL.mixUp!.foes.map((foe) => look.figureOf({ recruitId: foe }))).toEqual(LOOTING_HELL.mixUp!.foes.map(() => devil));
  });
});
