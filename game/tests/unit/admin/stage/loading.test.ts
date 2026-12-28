import { TransformNode, Vector3 } from "@babylonjs/core";
import { afterAll, describe, expect, it } from "vitest";
import { loadingOf } from "../../../../admin/stage/loading.ts";
import { engineMatrix } from "../../../../src/presentation/battle/babylon/engineSpace";
import { piecesOf } from "../../../../src/presentation/battle/babylon/modelPieces.ts";
import { cornersShown } from "../../support/bakedSkin.ts";
import { sceneOfModels } from "../../support/sceneOfModels.ts";

/** What is held, as each look has it: in full quality, and for pixel art, where a limb is a mesh for each of its colours. */
const LOOKS = ["wardrobe/held", "trial/dressed/sculpted/held"];
const WEAPONS = LOOKS.flatMap((look) => ["bow", "crossbow"].map((weapon) => ({ look, weapon })));
const NEAR = 0.03;
const { scene, library } = sceneOfModels(afterAll);

/** One of the game's own things to hold, hanging from a node of its own. */
async function held(look: string, name: string): Promise<{ readonly holder: TransformNode; readonly root: TransformNode }> {
  const container = await library.get(`models/${look}/${name}.glb`);
  const root = container.instantiateModelsToScene((mesh) => mesh, false, { doNotInstantiate: true }).rootNodes[0] as TransformNode;
  const holder = new TransformNode(name, scene);
  root.parent = holder;
  return { holder, root };
}

/** The corners of its parts of this name as they are drawn, bent as they are now, in the weapon. */
const cornersOf = (root: TransformNode, part: string) => piecesOf(root).filter(({ name }) => name.startsWith(part)).flatMap(({ mesh, local }) => cornersShown(mesh).map((corner) => Vector3.TransformCoordinates(corner, engineMatrix(local))));
const middleOf = (points: readonly Vector3[]) => points.reduce((sum, point) => sum.add(point), Vector3.Zero()).scale(1 / points.length);
/** The number of the corner furthest from a place. */
const furthest = (points: readonly Vector3[], from: Vector3) => points.reduce((far, point, index) => (Vector3.Distance(point, from) > Vector3.Distance(points[far]!, from) ? index : far), 0);
const nearest = (points: readonly Vector3[], to: Vector3) => Math.min(...points.map((point) => Vector3.Distance(point, to)));

describe("what a weapon shoots, in the editor's view", () => {
  it.each(WEAPONS)("curves the limbs of a $weapon as its string is pulled, which stays tied to them ($look)", async ({ look, weapon }) => {
    const [bow, shot] = [await held(look, weapon), await held(look, "arrow")];
    const load = loadingOf(bow.root, shot.holder);
    const parts = ["limb-upper", "limb-lower", "string-upper", "string-lower"].map((part) => ({ part, atRest: cornersOf(bow.root, part) }));
    const middle = middleOf(parts.filter(({ part }) => part.startsWith("string")).flatMap(({ atRest }) => atRest));
    const heart = middleOf(cornersOf(bow.root, "plain"));
    const along = parts[0]!.atRest[furthest(parts[0]!.atRest, middle)]!.subtract(parts[1]!.atRest[furthest(parts[1]!.atRest, middle)]!).normalize();
    // A bow's string is pulled away from its grip, and a crossbow's along its stock, whose middle is behind the string.
    const away = weapon === "bow" ? middle.subtract(heart) : heart.subtract(middle);
    const pull = away.subtract(along.scale(Vector3.Dot(away, along)));
    if (weapon === "crossbow") pull.z = 0;
    pull.normalize();
    const tail = middle.add(pull.scale(weapon === "bow" ? 0.3 : 0.15));
    shot.holder.position = Vector3.TransformCoordinates(tail, bow.root.computeWorldMatrix(true));
    load();
    for (const [limb, string] of [[parts[0]!, parts[2]!], [parts[1]!, parts[3]!]] as const) {
      const [bent, pulled] = [cornersOf(bow.root, limb.part), cornersOf(bow.root, string.part)];
      const tip = furthest(limb.atRest, middle);
      // How far out each corner is, 1 at the tip, and how far back it goes.
      const out = limb.atRest.map((corner) => Vector3.Dot(corner.subtract(middle), along) / Vector3.Dot(limb.atRest[tip]!.subtract(middle), along));
      const back = limb.atRest.map((corner, index) => Vector3.Dot(bent[index]!.subtract(corner), pull));
      const furthestBack = (from: number, to: number) => Math.max(...back.filter((_, index) => out[index]! >= from && out[index]! <= to));
      expect(back[tip]).toBeGreaterThan(0.05);
      // Its middle goes less than half as far as its tip does, as only something that curves has it, and not one that turns.
      expect(furthestBack(0.4, 0.6)).toBeLessThan(0.4 * back[tip]!);
      expect(furthestBack(0, 0.15)).toBeLessThan(0.01);
      expect(nearest(bent, pulled[furthest(pulled, tail)]!)).toBeLessThan(NEAR);
      expect(nearest(pulled, tail)).toBeLessThan(NEAR);
    }
  });

  it.each(WEAPONS)("leaves a $weapon with nothing on it as made ($look)", async ({ look, weapon }) => {
    const [bow, shot] = [await held(look, weapon), await held(look, "arrow")];
    const asMade = cornersOf(bow.root, "");
    shot.holder.position = new Vector3(0, -100, 0);
    loadingOf(bow.root, shot.holder)();
    for (const [index, corner] of cornersOf(bow.root, "").entries()) expect(Vector3.Distance(corner, asMade[index]!)).toBeLessThan(1e-4);
  });

  it.each(LOOKS)("is there while a move has it on the string, which goes with it, and gone once it is put away, the bow as made (%s)", async (look) => {
    const [bow, arrow] = [await held(look, "bow"), await held(look, "arrow")];
    const load = loadingOf(bow.root, arrow.holder);
    const atRest = cornersOf(bow.root, "string-");
    const middle = atRest.reduce((sum, corner) => sum.add(corner), Vector3.Zero()).scale(1 / atRest.length);
    const drawn = middle.add(new Vector3(middle.x, 0, middle.z).normalize().scale(0.3));
    const seen = () => arrow.root.getChildMeshes(false).every((mesh) => mesh.isEnabled());
    const inBow = bow.root.computeWorldMatrix(true);

    arrow.holder.position = Vector3.TransformCoordinates(drawn, inBow);
    load();
    expect(seen()).toBe(true);
    expect(nearest(cornersOf(bow.root, "string-"), drawn)).toBeLessThan(NEAR);

    arrow.holder.position = new Vector3(0, -100, 0);
    load();
    expect(seen()).toBe(false);
    for (const [index, corner] of cornersOf(bow.root, "string-").entries()) expect(Vector3.Distance(corner, atRest[index]!)).toBeLessThan(1e-4);
  });
});
