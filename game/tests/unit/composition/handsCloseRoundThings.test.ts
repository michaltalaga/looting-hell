import { afterAll, describe, expect, it } from "vitest";
import { FigureFiles } from "../../../admin/lootingHell/wardrobe/figureFiles";
import { campLooks } from "../../../src/composition/campLooks";
import type { BakedBody } from "../../../src/presentation/battle/babylon/bakedBody";
import { bakeBody } from "../../../src/presentation/battle/babylon/bakedBody";
import type { HeldMesh } from "../../../src/presentation/battle/babylon/heldMeshes";
import { heldModelOf } from "../../../src/presentation/battle/babylon/heldMeshes";
import type { FighterFigure, HeldPart } from "../../../src/presentation/battle/fighterFigure";
import { POSES } from "../../../src/presentation/camp/road/poses";
import type { HeldModel } from "../../../src/presentation/figures/heldModel";
import { fitMatrix } from "../../../src/presentation/figures/heldModel";
import { Matrix, spotIn } from "../../../src/presentation/space/matrix";
import { Vector3 } from "../../../src/presentation/space/vector3";
import { DRESSED_MODELS } from "../../../src/themes/lootingHell/figures/dressedModels";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { atOnce } from "../support/atOnce";
import type { SkinFace } from "../support/bakedSkin";
import { cornersShown, facesOf } from "../support/bakedSkin";
import { DRESSED_FIGURES, FIGURES_DRAWN } from "../support/dressedFighters";
import { GAME } from "../support/publicFiles";
import { sceneOfModels } from "../support/sceneOfModels";

/** What is held in both hands by whoever walks about with it. */
const FOR_BOTH_HANDS = /(arquebus|bow|halberd|spade|two-handed-sword)\.glb$/;
/** How far round what it holds a hand may be open at most, in degrees. */
const OPEN = 120;
const HOLDERS = FIGURES_DRAWN.flatMap(([look, figures]) =>
  DRESSED_FIGURES.flatMap((id) => {
    const figure = figures(id);
    const weapon = figure?.held.find(({ loaded, model }) => !loaded && FOR_BOTH_HANDS.test(model));
    return figure && weapon ? [{ look, id, figure, weapon }] : [];
  })
);
const ROWS = [0, 0.25, 0.5, 0.75];
/** The middle of a hand on a handle is this near to the middle of that, in metres, and for how much of a move at least. */
const ON_IT = 0.025;
const MOSTLY = 0.75;
const isBow = ({ model }: HeldPart) => model.endsWith("/bow.glb");

const { scene, library } = sceneOfModels(afterAll);

/** A figure's body in one of its own moves, or in one lent to it by the camp's, in the file of this name. */
const bodyOf = async ({ body }: FighterFigure, clip: string, camp: string | null = null): Promise<BakedBody> => {
  const lent = camp ? { groups: (await library.get(camp)).animationGroups, after: POSES.stand.clip } : null;
  return atOnce(bakeBody(body, await library.get(body), scene, new Set([clip]), { lent }));
};

/** The faces of the hand on this side. */
function handOf(body: BakedBody, show: readonly string[], side: string): readonly SkinFace[] {
  const bones = new RegExp(`^(hand|thumb|index|middle|ring|pinky)_(.*_)?${side}$`);
  return facesOf(body, show).filter((face) => face.every(({ shares }) => [...shares].reduce((sum, [bone, share]) => sum + (bones.test(bone) ? share : 0), 0) > 0.5));
}

type Face = readonly Vector3[];

/** The faces of a thing held, but for a bow's string. */
const solidOf = ({ pieces }: HeldModel<HeldMesh>): readonly Face[] =>
  pieces.filter(({ name }) => !name.startsWith("string-")).flatMap(({ mesh, local }) => {
    const [corners, order] = [cornersShown(mesh).map((corner) => spotIn(corner, local)), mesh.getIndices()!];
    return Array.from({ length: order.length / 3 }, (_, face) => [0, 1, 2].map((corner) => corners[order[face * 3 + corner]!]!));
  });

/** Where the edges of these faces go through a level plane. */
const cutAt = (faces: readonly Face[], height: number): readonly Vector3[] =>
  faces.flatMap((face) =>
    face.flatMap((from, corner) => {
      const to = face[(corner + 1) % 3]!;
      return (from.y - height) * (to.y - height) < 0 ? [Vector3.Lerp(from, to, (height - from.y) / (to.y - from.y))] : [];
    })
  );
const middleOf = (points: readonly Vector3[]) => points.reduce((sum, point) => sum.add(point), Vector3.Zero()).scale(1 / points.length);

/** How far round something, in degrees, nothing of a hand is, where the hand's middle is along it. */
function openRound(solid: readonly Face[], hand: readonly Face[]): number {
  const { y } = middleOf(hand.flat());
  const [held, skin] = [cutAt(solid, y), cutAt(hand, y)];
  if (held.length === 0 || skin.length === 0) return 360;
  const middle = middleOf(held);
  const round = skin.map(({ x, z }) => Math.atan2(z - middle.z, x - middle.x)).toSorted((one, other) => one - other);
  return (Math.max(...round.map((angle, index) => (index === 0 ? angle + 2 * Math.PI - round.at(-1)! : angle - round[index - 1]!))) * 180) / Math.PI;
}

/** From where a figure is into the axes of what it holds, in a row of its moves. */
const intoHeld = (body: BakedBody, part: HeldPart, held: HeldModel<HeldMesh>, row: number) => Matrix.Invert(fitMatrix(part, held.length).multiply(Matrix.FromArray(body.sockets.get(part.bone)!, row * 16)));

/** How far round what a figure holds this hand of it is open in a row of its moves, in degrees. */
function openIn(body: BakedBody, hand: readonly SkinFace[], part: HeldPart, held: HeldModel<HeldMesh>, row: number): number {
  const into = intoHeld(body, part, held, row);
  return openRound(solidOf(held), hand.map((face) => face.map(({ at }) => spotIn(at(row), into))));
}

describe("whoever holds something in both hands", () => {
  it.each(HOLDERS)("has each of them closed round it as they walk: $id ($look)", async ({ figure, weapon }) => {
    const [body, held] = [await bodyOf(figure, "walk"), heldModelOf(await library.get(weapon.model), () => {})];
    const { start, end } = body.clips.get("walk")!;
    // A bow is in the left hand alone until it is drawn.
    for (const side of isBow(weapon) ? ["l"] : ["r", "l"]) {
      const hand = handOf(body, figure.show, side);
      for (const share of ROWS) {
        const row = start + Math.round((end - start) * share);
        expect(openIn(body, hand, weapon, held, row), `${side}, row ${row}`).toBeLessThan(OPEN);
      }
    }
  });

  it.each(HOLDERS.filter(({ weapon }) => isBow(weapon)))("keeps a bow in the left hand however quickly the right one goes for an arrow and draws it: $id ($look)", async ({ figure, weapon }) => {
    const [body, held] = [await bodyOf(figure, "attack"), heldModelOf(await library.get(weapon.model), () => {})];
    const [hand, { start, end }] = [handOf(body, figure.show, "l"), body.clips.get("attack")!];
    for (let row = start; row <= end; row += 1) expect(openIn(body, hand, weapon, held, row), `row ${row - start}`).toBeLessThan(OPEN);
  });
});

describe("whoever digs in the camp, by a move made for hands of a usual size", () => {
  it.each(FIGURES_DRAWN)("has the middle of both hands on the spade, but for a moment: %s", async (_look, figures) => {
    const figure = campLooks(figures).lookFor(LOOTING_HELL.warbandTypes[0]!.id).figureOf({ villagerId: "undertaker" })!;
    const spade = figure.held.find(({ model }) => model.endsWith("/spade.glb"))!;
    const [body, held] = [await bodyOf(figure, "dig", figure.campClips), heldModelOf(await library.get(spade.model), () => {})];
    const { start, end } = body.clips.get("dig")!;
    const rows = Array.from({ length: end - start + 1 }, (_, row) => start + row);
    for (const side of ["r", "l"]) {
      const hand = handOf(body, figure.show, side);
      const isOnIt = (row: number) => {
        const { x, z } = middleOf(hand.flatMap((face) => face.map(({ at }) => spotIn(at(row), intoHeld(body, spade, held, row)))));
        return Math.hypot(x, z) < ON_IT;
      };
      expect(rows.filter(isOnIt).length / rows.length, side).toBeGreaterThan(MOSTLY);
    }
  });
});

describe("a figure of pixel art", async () => {
  const reach = async (model: string) => {
    const { transformNodes } = await library.get(model);
    return ["l", "r"].map((side) => {
      const [hand, middle] = [`hand_${side}`, `socket_hand_${side}`].map((name) => transformNodes.find((node) => node.name === name)!);
      return { long: middle!.position.length(), grown: (hand!.metadata as { gltf?: { extras?: { grown?: number } } } | null)?.gltf?.extras?.grown };
    });
  };

  it.each(await new FigureFiles(GAME).figures())("says how much larger its hands are than those of the body it is made on, for which moves are made: $id", async ({ id, outfit }) => {
    const [own, usual] = [await reach(DRESSED_MODELS.sculpted[id]!.body), await reach(outfit.model.replace(/^\//, ""))];
    for (const [side, { long, grown }] of own.entries()) expect(long / usual[side]!.long).toBeCloseTo(grown ?? 1, 2);
  });
});
