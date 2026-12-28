import type { Camera, Mesh, Scene, Texture } from "@babylonjs/core";
import { Color3, Color4, Constants, MeshBuilder, StandardMaterial } from "@babylonjs/core";
import { Matrix, wayIn } from "../../../space/matrix";
import { Vector3 } from "../../../space/vector3";
import type { Puff } from "../../crowd/shots/powder";
import { smokeSpot, softSpot } from "../atmosphere/softSpots";
import { InstanceBatch } from "../instanceBatch";

/** Powder smoke as hell's light leaves it: pale on top and where it is thick, dark underneath and as it thins out. */
const SMOKE = { pale: new Color3(1, 0.92, 0.82), dark: new Color3(0.3, 0.27, 0.25) } as const;
/** Fire from its coolest to its hottest: brighter than white, so that it glows. */
const FIRE = { cool: new Color3(1.5, 0.3, 0.04), hot: new Color3(3.2, 1.9, 0.6) } as const;
/** A flame's shine on the air round it: this many times as wide as it, and this strong; a grain of powder is too small for any. */
const SHINE = { wider: 6, strong: 0.03, from: 0.1 } as const;
/** A soft spot's edge can't be seen, so it is drawn this many times wider than the puff. */
const SOFT = 1.6;

/** Guns' fire and smoke in the 3D looks: soft round spots that face the viewer, smoke over what is behind it and fire shining through. */
export class PowderView {
  private readonly spots: readonly Texture[];
  private readonly smoke: InstanceBatch;
  private readonly fire: InstanceBatch;

  constructor(scene: Scene) {
    const [billow, spot] = [smokeSpot(scene), softSpot(scene)];
    this.spots = [billow, spot];
    this.smoke = batchOf("powder smoke", Constants.ALPHA_COMBINE, billow, scene);
    this.fire = batchOf("powder fire", Constants.ALPHA_ADD, spot, scene);
  }

  draw(puffs: readonly Puff[], camera: Camera): void {
    const seen = Matrix.of(camera.getWorldMatrix());
    const eye = seen.getTranslation();
    this.smoke.begin();
    // The furthest first, as each lies over those behind it.
    for (const { at, width, thick, turn, lit } of puffs.filter(({ heat }) => heat === 0).toSorted((one, other) => Vector3.DistanceSquared(other.at, eye) - Vector3.DistanceSquared(one.at, eye))) {
      this.smoke.add(facing(seen, at, width * SOFT, turn), Color3.Lerp(SMOKE.dark, SMOKE.pale, lit * Math.min(1, thick * 1.8)).toColor4(thick));
    }
    this.smoke.finish();
    this.fire.begin();
    for (const { at, width, heat, thick } of puffs.filter(({ heat }) => heat > 0)) {
      const colour = Color3.Lerp(FIRE.cool, FIRE.hot, heat);
      this.fire.add(facing(seen, at, width * SOFT), colour.toColor4(thick));
      if (width > SHINE.from) this.fire.add(facing(seen, at, width * SHINE.wider), new Color4(FIRE.cool.r, FIRE.cool.g, FIRE.cool.b, thick * SHINE.strong));
    }
    this.fire.finish();
  }

  dispose(): void {
    for (const { mesh } of [this.smoke, this.fire]) {
      mesh.material?.dispose();
      mesh.dispose();
    }
    for (const spot of this.spots) spot.dispose();
  }
}

/** A square this wide here, turned as the viewer is, and this much further round, in radians. */
function facing(seen: Matrix, at: Vector3, width: number, turn = 0): Matrix {
  const [right, up, ahead] = [Vector3.Right(), Vector3.Up(), Vector3.Forward()].map((axis) => wayIn(axis, seen).normalize()) as [Vector3, Vector3, Vector3];
  const square = Matrix.FromAxes(right, up, ahead).multiply(Matrix.Translation(at.x, at.y, at.z));
  return Matrix.RotationAxis(Vector3.Forward(), turn).multiply(Matrix.Scaling(width, width, width)).multiply(square);
}

function batchOf(name: string, blend: number, spot: Texture, scene: Scene): InstanceBatch {
  const mesh: Mesh = MeshBuilder.CreatePlane(name, { size: 1 }, scene);
  const material = new StandardMaterial(name, scene);
  material.disableLighting = true;
  material.backFaceCulling = false;
  material.emissiveColor = Color3.White();
  material.opacityTexture = spot;
  material.alphaMode = blend;
  mesh.material = material;
  mesh.hasVertexAlpha = true;
  mesh.isPickable = false;
  mesh.isVisible = false;
  return new InstanceBatch(mesh, { colours: true, settings: false });
}
