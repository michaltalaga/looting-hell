import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NullEngine, Scene, Vector3 } from "@babylonjs/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TRIAL_FIGURES } from "../../../src/composition/trialFigures";
import { FighterCrowd } from "../../../src/presentation/battle/babylon/fighterCrowd";
import type { FighterPose } from "../../../src/presentation/battle/babylon/fighterCrowd";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import type { FighterFigure } from "../../../src/presentation/battle/fighterFigure";
import type { Pace } from "../../../src/domain/battle/pace";
import { PACES } from "../../../src/rules/battle/tactics/paces";
import { stepByStep } from "../../../src/rules/battle/tactics/stepByStepPlayback";
import { TRIAL_BANDS } from "../../../src/themes/trialBattle/trialBands";
import { battleOf, fighterOf } from "../support/battleFixtures";
import { DRESSED_FIGHTERS } from "../support/dressedFighters";
import { repeatUntil } from "../support/repeatUntil";

const PUBLIC = join(import.meta.dirname, "../../../public");
const FRAME = 1 / 60;
const FROM = { x: 4, z: 4 };
/** Far enough for a few rounds of anybody's steps, in metres. */
const WAY = 8;
/** A foot is on the ground while it is this near to as low as it gets, in metres. */
const ON_THE_GROUND = 0.02;
/** A joint that swings this far ahead and back, in metres, doesn't merely ride along. */
const SWINGS = 0.1;
/** How far a foot on the ground may drift before it is lifted, in metres: it rolls from heel to toe. */
const DRIFT = 0.15;
/** The rounds of steps a second between which a body neither floats nor scurries. */
const ROUNDS = { fewest: 0.8, most: 1.8 };
/** Goes on no feet. */
const FOOTLESS = new Set(["worm"]);
/** Those with no run to change to at a faster pace: the beasts lope or crawl all the time, and the first figures of the trial battle, seen nowhere else, only patter faster. */
const NEVER_RUN = new Set(["hellhound", "dog", "worm", "three-armed-man", "peasant-woman"]);
const PATTER = 3.5;
/** Everyone a battle fields in these looks: the trial's fighters, and those that only missions field. */
const KINDS = [...new Set([...TRIAL_BANDS.flatMap((band) => band.recruits.map((recruit) => recruit.id)), ...DRESSED_FIGHTERS])];

let engine: NullEngine;
let scene: Scene;
let crowd: FighterCrowd;

beforeAll(() => {
  engine = new NullEngine();
  scene = new Scene(engine);
  crowd = new FighterCrowd(scene, new ModelLibrary(scene, (url) => Promise.resolve(new Uint8Array(readFileSync(join(PUBLIC, url))))));
});

afterAll(() => {
  crowd.dispose();
  scene.dispose();
  engine.dispose();
});

/** What a fighter shows in each frame of its way straight ahead. */
async function wayOf(figure: FighterFigure, pace: Pace): Promise<FighterPose[]> {
  const playback = stepByStep(() => pace);
  let state = battleOf([fighterOf("a", "south", { at: FROM, activity: playback.gait(), route: [{ x: FROM.x, z: FROM.z + WAY }] })]);
  const show = () => crowd.draw(state.fighters, () => figure, state.clock);
  show();
  await crowd.settled();
  const poses: FighterPose[] = [];
  repeatUntil(() => !playback.busy(state), () => {
    show();
    poses.push(crowd.poseOf("a", figure)!);
    state = playback.advance(state, FRAME);
  });
  crowd.draw([], () => null, state.clock);
  return poses;
}

/** Each time a foot stands on the ground: how far it drifts along the way until it is lifted, in metres. */
function drifts(poses: readonly FighterPose[]): number[] {
  const { joints } = poses[0]!.body;
  const paths = joints.map((joint) => poses.map(({ row, placement }) => Vector3.TransformCoordinates(Vector3.FromArray(joint, row * 3), placement)));
  // Feet are the joints lowest of all at some moment, of those that don't merely ride along.
  const swinging = paths.filter((path) => spanOf(path.map(({ z }, frame) => z - poses[frame]!.position.z)) > SWINGS);
  const feet = swinging.filter((path) => path.some(({ y }, frame) => swinging.every((other) => y <= other[frame]!.y)));
  return feet.flatMap((path) => {
    const lowest = Math.min(...path.map(({ y }) => y));
    const stands: number[][] = [[]];
    for (const { y, z } of path) {
      if (y < lowest + ON_THE_GROUND) stands.at(-1)!.push(z);
      else if (stands.at(-1)!.length > 0) stands.push([]);
    }
    return stands.filter((stand) => stand.length > 1).map(spanOf);
  });
}

const spanOf = (numbers: readonly number[]) => Math.max(...numbers) - Math.min(...numbers);

/** How many rounds of its steps a body goes through in a second, in the clip it shows. */
function roundsASecond(poses: readonly FighterPose[]): number {
  const { row: shown, body } = poses[0]!;
  const { start, end } = [...body.clips.values()].find((clip) => shown >= clip.start && shown <= clip.end)!;
  const rows = poses.slice(1).reduce((sum, { row }, index) => sum + ((row - poses[index]!.row + (end - start)) % (end - start)), 0);
  return rows / (end - start) / (poses.length * FRAME);
}

describe.each(Object.entries(TRIAL_FIGURES))("the %s figures", (_look, figures) => {
  const bodies = new Map(KINDS.map((kind) => [figures(kind)?.body, kind]));

  describe.each(PACES)("at the $id pace", (pace) => {
    it.each([...bodies.values()])("%s keeps the foot it stands on where it is, at steps neither too quick nor too slow", async (kind) => {
      const poses = await wayOf(figures(kind)!, pace);
      const runs = poses[0]!.body.clips.has("run");
      expect(runs).toBe(!NEVER_RUN.has(kind));
      const rounds = roundsASecond(poses);
      expect(rounds).toBeGreaterThan(ROUNDS.fewest);
      expect(rounds).toBeLessThan(runs || pace.gait === "walking" ? ROUNDS.most : PATTER);
      if (FOOTLESS.has(kind)) return;
      const drifted = drifts(poses);
      expect(drifted.length).toBeGreaterThan(0);
      expect(Math.max(...drifted)).toBeLessThan(DRIFT);
    });
  });
});
