import type { Scene } from "@babylonjs/core";
import { Color3, Mesh, MeshBuilder, StandardMaterial, VertexData } from "@babylonjs/core";
import { Matrix } from "../../../space/matrix";
import { Quaternion } from "../../../space/quaternion";
import { Vector3 } from "../../../space/vector3";
import type { FlyingDrop, Spattered, Spot } from "../../blood/spatter";
import { fraction } from "../../fraction";
import { InstanceBatch } from "../instanceBatch";

/** How much longer than wide a drop is drawn for each metre a second it flies: a streak reads as flying. */
const STREAK = 0.6;
/** How far above the ground or a floor spots lie: over it, but under the grid's lines and the marks round fighters. */
const LIFT = 0.02;
/** How bright it is where no light falls. */
const IN_THE_DARK = 0.2;
/** A wet spot is this much darker than a drop: it has soaked in. */
const SOAKED = 0.5;
/** A spot's edge: how many corners it has, and how far in from its widest the deepest of them lie. */
const CORNERS = 11;
const RAGGED = 0.45;
const FORWARD = Vector3.Forward();

/** Blood in the 3D looks: streaks in the air, and spots flat on the ground. */
export class BloodView {
  private readonly drops: InstanceBatch;
  private readonly spots: InstanceBatch;

  constructor(scene: Scene) {
    // White, for each instance's colour to dye. It has no shine: the lights are so strong that a spot would glare white.
    const plain = new StandardMaterial("blood", scene);
    plain.emissiveColor = Color3.White().scale(IN_THE_DARK);
    plain.specularColor = Color3.Black();
    this.drops = batchOf(MeshBuilder.CreateIcoSphere("blood drops", { radius: 0.5, subdivisions: 1, flat: false }, scene), plain);
    this.spots = batchOf(raggedSpot(scene), plain);
  }

  draw({ flying, lying }: Spattered): void {
    fill(this.drops, flying, dropPlace, () => 1);
    fill(this.spots, lying, spotPlace, ({ of }) => (of.wet ? SOAKED : 1));
  }

  dispose(): void {
    this.drops.mesh.material?.dispose();
    for (const batch of [this.drops, this.spots]) batch.mesh.dispose();
  }
}

/** A flat spot 1 metre wide, its edge uneven. */
function raggedSpot(scene: Scene): Mesh {
  const edge = Array.from({ length: CORNERS }, (_, corner) => {
    const [angle, out] = [(corner / CORNERS) * Math.PI * 2, 0.5 * (1 - RAGGED * fraction(corner))];
    return [Math.sin(angle) * out, 0, Math.cos(angle) * out];
  });
  const data = new VertexData();
  data.positions = [0, 0, 0, ...edge.flat()];
  data.normals = Array.from({ length: CORNERS + 1 }, () => [0, 1, 0]).flat();
  data.indices = edge.flatMap((_, corner) => [0, ((corner + 1) % CORNERS) + 1, corner + 1]);
  const spot = new Mesh("blood spots", scene);
  data.applyToMesh(spot);
  spot.receiveShadows = true;
  return spot;
}

function batchOf(mesh: Mesh, material: StandardMaterial): InstanceBatch {
  mesh.material = material;
  mesh.isPickable = false;
  mesh.isVisible = false;
  return new InstanceBatch(mesh, { colours: true, settings: false });
}

function fill<T extends FlyingDrop | Spot>(batch: InstanceBatch, all: readonly T[], placeOf: (each: T) => Matrix, shadeOf: (each: T) => number): void {
  batch.begin();
  for (const each of all) batch.add(placeOf(each), Color3.FromHexString(each.of.colour).scale(shadeOf(each)));
  batch.finish();
}

function dropPlace({ x, y, z, speed, width }: FlyingDrop): Matrix {
  const way = new Vector3(speed.x, speed.y, speed.z);
  const long = width * (1 + way.length() * STREAK);
  const turn = Quaternion.FromUnitVectors(FORWARD, way.normalize());
  return Matrix.Compose(new Vector3(width, width, long), turn, new Vector3(x, y, z));
}

function spotPlace({ x, y, z, width, length, turn }: Spot): Matrix {
  return Matrix.Compose(new Vector3(width, 1, length), Quaternion.RotationYawPitchRoll(turn, 0, 0), new Vector3(x, y + LIFT, z));
}
