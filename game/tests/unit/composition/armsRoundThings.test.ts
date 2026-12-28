import type { Vector3 as EngineVector } from "@babylonjs/core";
import { NullEngine, Scene } from "@babylonjs/core";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FIGURE_SETS } from "../../../src/composition/figureSets";
import { BabylonFigures } from "../../../src/presentation/battle/babylon/babylonFigures";
import { engineVector } from "../../../src/presentation/battle/babylon/engineSpace";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { CrowdModels } from "../../../src/presentation/battle/crowd/crowdModels";
import { PLAYED, RATES } from "../../../src/presentation/battle/crowd/fighterClips";
import type { FighterFigure } from "../../../src/presentation/battle/fighterFigure";
import { hugging } from "../../../src/presentation/battle/fighterFigure";
import type { Body } from "../../../src/presentation/figures/body";
import { bodyPointsOf } from "../../../src/presentation/figures/bodyPoints";
import { ARMS_FULL } from "../../../src/presentation/figures/clips";
import type { InHand } from "../../../src/presentation/figures/heldModels";
import { ARMS } from "../../../src/presentation/figures/onBody/standing";
import { boxOf, inThrees } from "../../../src/presentation/space/box";
import { Matrix, spotIn, wayIn } from "../../../src/presentation/space/matrix";
import { Vector3 } from "../../../src/presentation/space/vector3";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { pointsOn } from "../support/solids";

const PUBLIC = join(import.meta.dirname, "../../../public");
/** Whatever loot takes both hands. */
const LARGE = [...new Set(LOOTING_HELL.loot.flatMap(({ carried }) => (carried?.bulk === "hands" ? [carried.prop] : [])))];
/** Everybody whom a player may send. */
const FIGHTERS = LOOTING_HELL.warbandTypes.flatMap(({ recruits }) => recruits.flatMap(({ figure }) => figure ?? []));
const LOOKS = ["smooth", "pixel"] as const;
/** The rows of a move are looked at this far apart. */
const EVERY = 8;
/** The hollow of a hand is no further than this from what it holds, in metres: hands made for pixel art are half as large again. */
const NEAR = { smooth: 0.06, pixel: 0.1 } as const;
/** And no further than this from its side. */
const BY_ITS_SIDE = 0.09;
/** Of a painting's thickness, how much a body may press into it as they are struck, in metres. */
const PRESSED = 0.02;
/** A weapon on the back is this near to it, and one more lies over it, in metres. */
const [CLOSE, OVER_ANOTHER] = [0.08, 0.05];

let engine: NullEngine;
let scene: Scene;
let models: CrowdModels;

beforeAll(() => {
  engine = new NullEngine();
  scene = new Scene(engine);
  const library = new ModelLibrary(scene, (url) => Promise.resolve(new Uint8Array(readFileSync(join(PUBLIC, url)))));
  models = new CrowdModels(new BabylonFigures(scene, library), { played: PLAYED, rates: RATES });
});
afterAll(() => {
  scene.dispose();
  engine.dispose();
});

const cornersOf = ({ model, placed }: InHand) => model.corners.map((corner) => spotIn(corner, placed));
const fleshOf = (body: Body, { show }: FighterFigure, row: number) => inThrees(bodyPointsOf(body, show, ARMS).as(body.rows.read(row)));
/** Points all over something as it is made: a box round it would do for a hand beside the empty air over a relic's cushion. */
const pointsOf = ({ model }: InHand) => inThrees(model.pieces.flatMap((piece) => {
  const [corners, faces] = [piece.corners.map(engineVector), piece.faces()];
  return Array.from({ length: faces.length / 3 }, (_, face) => pointsOn(...([0, 1, 2].map((corner) => corners[faces[face * 3 + corner]!]!) as [EngineVector, EngineVector, EngineVector]))).flat();
}));
const socketOf = (body: Body, name: string, row: number) => Matrix.FromArray(body.sockets.get(name)!, row * 16).getTranslation();

/** How far ahead a thing's front is at each height, as made: straight from its foot to its top, so that one leaning back is one too. */
function frontOf(corners: readonly Vector3[]): (y: number) => number {
  const { min, max } = boxOf(corners);
  const quarter = (max.y - min.y) / 4;
  const foremost = (of: readonly Vector3[]) => of.reduce((most, corner) => (corner.z > most.z ? corner : most));
  const [low, high] = [foremost(corners.filter(({ y }) => y <= min.y + quarter)), foremost(corners.filter(({ y }) => y >= max.y - quarter))];
  return (y) => low.z + ((high.z - low.z) * (y - low.y)) / (high.y - low.y);
}

/** The smallest distance from any of these spots to something held, taken for the box round it as it is made. */
function gapTo({ model, placed }: InHand, spots: readonly Vector3[]): number {
  const [{ min, max }, toOwn, size] = [boxOf(model.corners), Matrix.Invert(placed), wayIn(Vector3.Up(), placed).length()];
  return size * spots.reduce((least, spot) => {
    const own = spotIn(spot, toOwn);
    return Math.min(least, Vector3.Distance(own, Vector3.Maximize(min, Vector3.Minimize(own, max))));
  }, Infinity);
}

/** Every so many rows of everything somebody does with their arms full. */
function* rowsOf(body: Body): Iterable<{ readonly clip: string; readonly row: number }> {
  for (const clip of Object.values(ARMS_FULL)) {
    const { start, end } = body.clips.get(clip)!;
    for (let row = start; row <= end; row += EVERY) yield { clip, row };
  }
}

/** The furthest something is from where it should be, and when. */
class Worst {
  by = 0;
  at = "";

  look(by: number, at: string): void {
    if (by > this.by) [this.by, this.at] = [by, at];
  }
}

describe.each(LOOKS)("whoever carries something large, in the look %s", (look) => {
  it.each(FIGHTERS)("has both hands at its sides and it before them, and what they held on their back: %s", async (id) => {
    const [offIt, offIts, through, inGround, hovers] = [new Worst(), new Worst(), new Worst(), new Worst(), new Worst()];
    for (const prop of LARGE) {
      const figure = hugging(FIGURE_SETS[look](id)!, `models/props/${prop}.glb`);
      models.askFor(figure);
      await models.settled();
      const body = models.body(figure)!;
      let points: readonly Vector3[] | null = null;
      for (const { clip, row } of rowsOf(body)) {
        const at = `${prop}, ${clip}, row ${row}`;
        const inHand = models.inHand(figure, body, row, Matrix.Identity());
        const thing = inHand.find(({ part }) => part.fitted === "hugged")!;
        // As it is made, seen from its own middle.
        points ??= pointsOf(thing);
        const [own, front, toOwn] = [boxOf(thing.model.corners), frontOf(thing.model.corners), Matrix.Invert(thing.placed)];
        for (const [hand, side] of [["socket_hand_r", own.min.x], ["socket_hand_l", own.max.x]] as const) {
          const hollow = spotIn(socketOf(body, hand, row), toOwn);
          offIts.look(Math.abs(hollow.x - side), at);
          offIt.look(Math.min(...points.map((point) => Vector3.Distance(point, hollow))), at);
        }
        const flesh = fleshOf(body, figure, row);
        for (const spot of flesh) {
          const { x, y, z } = spotIn(spot, toOwn);
          if (x > own.min.x && x < own.max.x && y > own.min.y && y < own.max.y) through.look(z - front(y), at);
        }
        for (const [index, weapon] of inHand.filter(({ part }) => part.fitted === "slung").entries()) {
          inGround.look(-boxOf(cornersOf(weapon)).min.y, `${at}, ${weapon.part.model}`);
          hovers.look(gapTo(weapon, flesh) - index * OVER_ANOTHER, `${at}, ${weapon.part.model}`);
        }
      }
    }
    expect(offIt.by, `a hand off it: ${offIt.at}`).toBeLessThan(NEAR[look]);
    expect(offIts.by, `a hand off its side: ${offIts.at}`).toBeLessThan(BY_ITS_SIDE);
    expect(through.by, `the body through its front: ${through.at}`).toBeLessThan(PRESSED);
    expect(inGround.by, `what is on the back in the ground: ${inGround.at}`).toBe(0);
    expect(hovers.by, `what is on the back off it: ${hovers.at}`).toBeLessThan(CLOSE);
  });
});
