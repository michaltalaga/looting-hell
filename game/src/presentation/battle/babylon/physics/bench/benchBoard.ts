import { Color3, MeshBuilder, PhysicsAggregate, PhysicsShapeType, StandardMaterial } from "@babylonjs/core";
import type { Mesh, Scene } from "@babylonjs/core";
import { COLLIDES_WITH, COLLISION } from "../collisionGroups.ts";

/** The bench's ground, in metres a side, and the walls and crates that remains bounce off. */
const GROUND_SIZE = 60;
const GROUND_THICKNESS = 1;
const GROUND_COLOR = new Color3(0.32, 0.29, 0.24);
const STONE_COLOR = new Color3(0.5, 0.47, 0.42);
const WOOD_COLOR = new Color3(0.45, 0.3, 0.18);

interface Block {
  readonly name: string;
  readonly size: readonly [number, number, number];
  readonly at: readonly [number, number];
  readonly turn: number;
  readonly color: Color3;
}

const BLOCKS: readonly Block[] = [
  { name: "wall-north", size: [16, 2.5, 0.6], at: [0, 11], turn: 0, color: STONE_COLOR },
  { name: "wall-east", size: [0.6, 2.5, 12], at: [11, 2], turn: 0, color: STONE_COLOR },
  { name: "wall-west", size: [0.6, 1.4, 8], at: [-12, -3], turn: 0.3, color: STONE_COLOR },
  { name: "crate-1", size: [1.2, 1.2, 1.2], at: [6, -8], turn: 0.4, color: WOOD_COLOR },
  { name: "crate-2", size: [1, 1, 1], at: [-7, 8], turn: 1.1, color: WOOD_COLOR },
  { name: "cart", size: [3, 1.1, 1.6], at: [-4, -11], turn: -0.2, color: WOOD_COLOR },
];

/** A flat board with a few walls and crates, each a fixed physics body that remains land on and bounce off. */
export function benchBoard(scene: Scene): Mesh[] {
  const ground = MeshBuilder.CreateBox("ground", { width: GROUND_SIZE, height: GROUND_THICKNESS, depth: GROUND_SIZE }, scene);
  ground.position.y = -GROUND_THICKNESS / 2;
  ground.material = plain(scene, "ground", GROUND_COLOR);
  const blocks = BLOCKS.map((block) => {
    const [width, height, depth] = block.size;
    const mesh = MeshBuilder.CreateBox(block.name, { width, height, depth }, scene);
    mesh.position.set(block.at[0], height / 2, block.at[1]);
    mesh.rotation.y = block.turn;
    mesh.material = plain(scene, block.name, block.color);
    return mesh;
  });
  const meshes = [ground, ...blocks];
  for (const mesh of meshes) fixed(mesh, scene);
  return meshes;
}

function fixed(mesh: Mesh, scene: Scene): void {
  const aggregate = new PhysicsAggregate(mesh, PhysicsShapeType.BOX, { mass: 0 }, scene);
  aggregate.shape.filterMembershipMask = COLLISION.world;
  aggregate.shape.filterCollideMask = COLLIDES_WITH.world;
}

function plain(scene: Scene, name: string, color: Color3): StandardMaterial {
  const material = new StandardMaterial(`${name}-material`, scene);
  material.diffuseColor = color;
  material.specularColor = Color3.Black();
  return material;
}
