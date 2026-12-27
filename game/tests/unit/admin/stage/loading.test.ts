import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NullEngine, Scene, TransformNode, Vector3 } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadingOf } from "../../../../admin/stage/loading.ts";
import { piecesOf } from "../../../../src/presentation/battle/babylon/modelPieces.ts";
import { ModelLibrary } from "../../../../src/presentation/battle/babylon/modelLibrary.ts";

const MODELS = join(import.meta.dirname, "../../../../public/models");
/** What is held, as each look has it: in full quality, and for pixel art, where a limb is a mesh for each of its colours. */
const LOOKS = ["wardrobe/held", "trial/dressed/sculpted/held", "trial/dressed/clear/held"];
const WEAPONS = LOOKS.flatMap((look) => ["bow", "crossbow"].map((weapon) => ({ look, weapon })));
const NEAR = 0.03;
let engine: NullEngine;
let scene: Scene;

beforeEach(() => {
  engine = new NullEngine();
  scene = new Scene(engine);
});

afterEach(() => {
  scene.dispose();
  engine.dispose();
});

/** One of the game's own things to hold, hanging from a node of its own. */
async function held(look: string, name: string): Promise<{ readonly holder: TransformNode; readonly root: TransformNode }> {
  const container = await new ModelLibrary(scene, (url) => Promise.resolve(new Uint8Array(readFileSync(join(MODELS, look, url))))).get(`${name}.glb`);
  const root = container.instantiateModelsToScene((mesh) => mesh, false, { doNotInstantiate: true }).rootNodes[0] as TransformNode;
  const holder = new TransformNode(name, scene);
  root.parent = holder;
  return { holder, root };
}

/** Every corner of its string and limbs. */
const cornersOf = (root: TransformNode, part: string) => piecesOf(root).filter(({ name }) => name.startsWith(part)).flatMap(({ corners }) => corners);
const nearest = (points: readonly Vector3[], to: Vector3) => Math.min(...points.map((point) => Vector3.Distance(point, to)));

describe("what a weapon shoots, in the editor's view", () => {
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
