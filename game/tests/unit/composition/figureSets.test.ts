import { afterAll, describe, expect, it } from "vitest";
import { FIGURE_SETS } from "../../../src/composition/figureSets";
import { swinging } from "../../../src/domain/battle/blow";
import { BabylonFigures } from "../../../src/presentation/battle/babylon/babylonFigures";
import { heldModelOf } from "../../../src/presentation/battle/babylon/heldMeshes";
import { FighterCrowd } from "../../../src/presentation/battle/crowd/fighterCrowd";
import type { FighterFigure } from "../../../src/presentation/battle/fighterFigure";
import { fitMatrix } from "../../../src/presentation/figures/heldModel";
import { Matrix, spotIn } from "../../../src/presentation/space/matrix";
import { Vector3 } from "../../../src/presentation/space/vector3";
import { HexSpace } from "../../../src/rules/battle/hexSpace";
import { DRESSED_MODELS } from "../../../src/themes/lootingHell/figures/dressedModels";
import { TRIAL_BANDS } from "../../../src/themes/trialBattle/trialBands";
import { boardOf, fighterOf, USUAL_STRIKE } from "../support/battleFixtures";
import { asShown } from "../support/battleShown";
import { DRESSED_FIGHTERS } from "../support/dressedFighters";
import { sceneOfModels } from "../support/sceneOfModels";

const KINDS = [...new Set(TRIAL_BANDS.flatMap((band) => band.recruits.map((recruit) => recruit.id)))];
/** Everyone there is a figure of: the trial's own fighters, and those that only missions field. */
const EVERYONE = [...new Set([...KINDS, ...DRESSED_FIGHTERS])];
const PLAYED = ["idle", "walk", "attack", "hit", "death"];
/** The bone a figure strikes with: at the tip of what it strikes with, or where it holds the weapon the game gives it. */
const STRIKES = "socket_hand_r";
/** How broad a held thing may be across its length, in metres: the broadest is a crossbow, made larger for pixel art. */
const WIDEST_HELD = 0.9;
/** How near its target's middle a blow must come to be seen to land, and how far past it would come out behind, in metres. */
const LANDS = 0.4;
const HALF_A_BODY = 0.2;
/** How near to as far as it gets what strikes must be as the blow lands, in metres. */
const ARRIVED = 0.1;
const FRAME = 1 / 30;
const SPOT = { x: 10, z: 10 };

describe("the figures of every look", () => {
  it("has every dressed figure sculpted for pixel art as well", () => {
    expect(Object.keys(DRESSED_MODELS.sculpted)).toEqual(Object.keys(DRESSED_MODELS.smooth));
  });

  it("draws skeletons that splinter where the others bleed", () => {
    for (const figures of Object.values(FIGURE_SETS)) {
      for (const recruitId of KINDS) expect(figures(recruitId)?.spills?.wet ?? true, recruitId).toBe(!recruitId.includes("skeleton"));
    }
  });
});

describe.each([["ordinary 3D", FIGURE_SETS.smooth], ["pixel art", FIGURE_SETS.pixel], ["the look with drawings", FIGURE_SETS.drawn]] as const)("the figures made for %s", (_look, figureOf) => {
  const { scene, library } = sceneOfModels(afterAll);
  const crowd = new FighterCrowd(new BabylonFigures(scene, library));
  afterAll(() => crowd.dispose());

  /** A figure's body, made ready when its own test asks for it: all of them at once take longer than a slow machine may. */
  async function bodyOf(kind: string) {
    const fighter = fighterOf(kind, "south", { recruitId: kind, at: SPOT });
    const made = async () => {
      crowd.draw([asShown(fighter)], ({ guise }) => figureOf(guise.recruitId), 0);
      await crowd.settled();
    };
    await made();
    // What it holds is asked for once its body is there.
    await made();
    return crowd.bakedBodies().find((body) => body.url === figureOf(kind)?.body);
  }

  /** The corners of what a figure strikes with, in its striking bone's own axes. */
  async function strikingPoints({ held }: FighterFigure): Promise<readonly Vector3[]> {
    const weapon = held.find(({ bone }) => bone === STRIKES);
    if (!weapon) return [Vector3.Zero()];
    const { corners, length } = heldModelOf(await library.get(weapon.model), () => {});
    return corners.map((corner) => spotIn(corner, fitMatrix(weapon, length)));
  }

  it.each(EVERYONE)("%s has every mesh it shows, and every move the battle plays", async (kind) => {
    const body = (await bodyOf(kind))!;
    const { show, marks = {} } = figureOf(kind)!;
    // Beside what it shows, only what it would with an injury for good.
    expect(new Set(body.parts.map((part) => part.name))).toEqual(new Set([...show, ...Object.values(marks).flatMap(({ adds }) => adds)]));
    for (const clip of PLAYED) expect(body.clips.has(clip), clip).toBe(true);
    for (const { bone } of figureOf(kind)!.held) expect(body.sockets.has(bone), bone).toBe(true);
  });

  it.each(EVERYONE)("%s holds things a hand can hold, and nothing left over from their making", async (kind) => {
    for (const { model } of figureOf(kind)!.held) {
      const { corners } = heldModelOf(await library.get(model), () => {});
      const sizes = (["x", "y", "z"] as const).map((axis) => Math.max(...corners.map((corner) => corner[axis])) - Math.min(...corners.map((corner) => corner[axis])));
      const [, breadth] = sizes.sort((a, b) => b - a);
      expect(breadth, model).toBeLessThan(WIDEST_HELD);
    }
  });

  it.each(EVERYONE)("%s reaches the enemy beside it as the battle lands its blow, never coming out behind", async (kind) => {
    const figure = figureOf(kind) as FighterFigure;
    const fighter = fighterOf(kind, "south", { recruitId: kind, at: SPOT });
    const strikes = (await bodyOf(kind))!.sockets.get(STRIKES)!;
    const points = await strikingPoints(figure);
    const distance = nextDistance();
    let time = 10;
    const reached: { readonly landed: boolean; readonly z: number }[] = [];
    const { landsAfter, endsAfter } = USUAL_STRIKE;
    const striking = swinging(fighter, { ...fighter, id: "target", at: { x: SPOT.x, z: SPOT.z + distance } }, time, USUAL_STRIKE);
    const landsAt = time + landsAfter;
    for (const ends = time + endsAfter; time < ends; time += FRAME) {
      crowd.draw([asShown(striking)], () => figure, time);
      const pose = crowd.poseOf(kind, figure)!;
      const place = Matrix.FromArray(strikes, pose.row * 16);
      const seen = points.map((point) => spotIn(point, place)).filter(({ y }) => y > 0);
      reached.push({ landed: time >= landsAt, z: pose.position.z - SPOT.z + Math.max(...seen.map(({ z }) => z)) });
    }
    const furthest = Math.max(...reached.map(({ z }) => z));
    expect(reached.find(({ landed }) => landed)!.z).toBeGreaterThan(furthest - ARRIVED);
    expect(furthest).toBeGreaterThan(distance - LANDS);
    expect(furthest).toBeLessThan(distance + HALF_A_BODY);
  });
});

/** How far apart two fighters on neighbouring hexes stand, in metres. */
function nextDistance(): number {
  const space = new HexSpace(boardOf());
  const cell = space.cells.find((each) => space.neighbours(each).length === 6)!;
  const [next] = space.neighbours(cell);
  return Math.hypot(next!.x - cell.x, next!.z - cell.z);
}
