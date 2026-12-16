import { Color3, Matrix, MeshBuilder, StandardMaterial } from "@babylonjs/core";
import type { Mesh, Scene } from "@babylonjs/core";
import type { BattleFighter, BattleFighterId } from "../../../domain/battle/battleState";
import { isStanding } from "../../../domain/battle/battleState";
import { InstanceBatch } from "./instanceBatch";

/** Each side's colour, in the order of sides. */
export const SIDE_COLOURS: readonly string[] = ["#e0a43a", "#6a96e8", "#c05ac8", "#5ac87a"];
const BASE_RADIUS = 0.36;
const RING_DIAMETER = 0.95;
const MARK_DIAMETER = 0.45;
/** How far above the ground markers sit, so the ground never covers them. */
const LIFT = 0.03;
const CHOSEN_COLOUR = Color3.FromHexString("#fff2c0");

/** What the board shows under fighters: a base in its side's colour, a ring round those chosen, and where they are headed. */
export class Markers {
  private readonly bases: InstanceBatch;
  private readonly rings: InstanceBatch;
  private readonly marks: InstanceBatch;

  constructor(scene: Scene) {
    this.bases = new InstanceBatch(flat(MeshBuilder.CreateDisc("bases", { radius: BASE_RADIUS, tessellation: 24 }, scene), scene, Color3.White(), 0.85), { colours: true, settings: false });
    this.rings = new InstanceBatch(flat(MeshBuilder.CreateTorus("chosen", { diameter: RING_DIAMETER, thickness: 0.06, tessellation: 32 }, scene), scene, CHOSEN_COLOUR, 1), { colours: false, settings: false });
    this.marks = new InstanceBatch(flat(MeshBuilder.CreateTorus("headed", { diameter: MARK_DIAMETER, thickness: 0.05, tessellation: 16 }, scene), scene, CHOSEN_COLOUR, 0.7), { colours: false, settings: false });
  }

  draw(fighters: readonly BattleFighter[], chosen: ReadonlySet<BattleFighterId>, sideIndex: (sideId: string) => number): void {
    const standing = fighters.filter(isStanding);
    const picked = standing.filter((fighter) => chosen.has(fighter.id));
    put(this.bases, standing.map((fighter) => fighter.at), standing.map((fighter) => Color3.FromHexString(SIDE_COLOURS[sideIndex(fighter.sideId) % SIDE_COLOURS.length] as string)));
    put(this.rings, picked.map((fighter) => fighter.at));
    put(this.marks, picked.flatMap((fighter) => (fighter.order.type === "moveTo" ? [fighter.order.to] : [])));
  }

  dispose(): void {
    for (const batch of [this.bases, this.rings, this.marks]) batch.mesh.dispose();
  }
}

/** A marker shape laid flat, drawn without light in its own colour, never picked. */
function flat(mesh: Mesh, scene: Scene, colour: Color3, alpha: number): Mesh {
  if (mesh.name === "bases") mesh.rotation.x = Math.PI / 2;
  mesh.bakeCurrentTransformIntoVertices();
  const material = new StandardMaterial(`${mesh.name} marker`, scene);
  material.disableLighting = true;
  material.diffuseColor = Color3.Black();
  // Each instance's colour multiplies this.
  material.emissiveColor = colour;
  material.alpha = alpha;
  mesh.material = material;
  mesh.isPickable = false;
  mesh.isVisible = false;
  return mesh;
}

function put(batch: InstanceBatch, spots: readonly { readonly x: number; readonly z: number }[], colours?: readonly Color3[]): void {
  batch.begin();
  spots.forEach((spot, index) => batch.add(Matrix.Translation(spot.x, LIFT, spot.z), colours?.[index]));
  batch.finish();
}
