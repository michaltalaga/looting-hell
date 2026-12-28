import type { Scene } from "@babylonjs/core";
import { Color3, Mesh, VertexData } from "@babylonjs/core";
import { Matrix } from "../../../space/matrix";
import { Quaternion } from "../../../space/quaternion";
import { Vector3 } from "../../../space/vector3";
import type { Spattered } from "../../blood/spatter";
import { InstanceBatch } from "../instanceBatch";
import type { PixelCamera } from "./pixelCamera";
import type { PixelMaterials } from "./pixelMaterials";
import type { PixelKind } from "./pixelShaders";
import { alphaOf, INKED_VERTEX, KIND } from "./pixelShaders";

/** How far above the ground or a floor spots lie: over it, but under the rings round fighters. */
const LIFT = 0.02;
/** Both are drawn this much larger than in smooth 3D, to be some pixels wide; and a wet spot is this much darker than a drop. */
const LARGER = 2;
const SOAKED = 0.62;

/** Blood in pixel art: each drop in the air a square of whole art pixels, without an outline, which would swallow it; spots flat on the ground. */
export class PixelBlood {
  private readonly drops: InstanceBatch;
  private readonly spots: InstanceBatch;
  /** Those on the floors of houses, which are part of the house for the picture, or it would draw them round in black. */
  private readonly spotsOnFloors: InstanceBatch;

  constructor(scene: Scene, materials: PixelMaterials) {
    this.drops = batchOf("blood drops", { positions: [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], normal: [0, 0, 1], kind: KIND.glow }, scene, materials);
    const flat = { positions: [-0.5, 0, 0, 0, 0, -0.5, 0.5, 0, 0, 0, 0, 0.5], normal: [0, 1, 0] };
    this.spots = batchOf("blood spots", { ...flat, kind: KIND.ground }, scene, materials);
    this.spotsOnFloors = batchOf("blood spots on floors", { ...flat, kind: KIND.scenery }, scene, materials);
  }

  get drawn(): readonly Mesh[] {
    return [this.drops.mesh, this.spots.mesh, this.spotsOnFloors.mesh];
  }

  draw({ flying, lying }: Spattered, camera: PixelCamera): void {
    this.drops.begin();
    for (const { x, y, z, width, of } of flying) {
      const spot = camera.spotOf(new Vector3(x, y, z));
      const size = Math.max(1, Math.round(width * LARGER * camera.densityAt(spot.depth)));
      this.drops.add(camera.squareAt(Math.round(spot.x - size / 2), Math.round(spot.y - size / 2), spot.depth, size, size), Color3.FromHexString(of.colour));
    }
    this.drops.finish();
    const [spots, onFloors] = [this.spots, this.spotsOnFloors];
    for (const batch of [spots, onFloors]) batch.begin();
    for (const { x, y, z, width, length, turn, of } of lying) (y === 0 ? spots : onFloors).add(Matrix.Compose(new Vector3(width * LARGER, 1, length * LARGER), Quaternion.RotationYawPitchRoll(turn, 0, 0), new Vector3(x, y + LIFT, z)), Color3.FromHexString(of.colour).scale(of.wet ? SOAKED : 1));
    for (const batch of [spots, onFloors]) batch.finish();
  }

  dispose(): void {
    for (const mesh of this.drawn) mesh.dispose();
  }
}

/** Instances of a flat square with these corners, each in one colour of its own. */
function batchOf(name: string, { positions, normal, kind }: { readonly positions: number[]; readonly normal: readonly number[]; readonly kind: PixelKind }, scene: Scene, materials: PixelMaterials): InstanceBatch {
  const mesh = new Mesh(name, scene);
  const data = new VertexData();
  data.positions = positions;
  data.normals = [...normal, ...normal, ...normal, ...normal];
  data.uvs = [0, 0, 1, 0, 1, 1, 0, 1];
  data.indices = [0, 1, 2, 0, 2, 3];
  data.applyToMesh(mesh);
  mesh.material = materials.keep(name, { vertexSource: INKED_VERTEX, fragmentSource: `varying vec3 vInk; void main() { gl_FragColor = vec4(vInk, ${alphaOf(kind)}); }` });
  mesh.isPickable = false;
  mesh.isVisible = false;
  return new InstanceBatch(mesh, { colours: true, settings: false });
}
