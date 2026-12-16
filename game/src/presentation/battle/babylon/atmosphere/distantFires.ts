import { Color3, Color4, Constants, Mesh, MeshBuilder, ParticleSystem, StandardMaterial, Vector3 } from "@babylonjs/core";
import type { InstancedMesh, Particle, Scene, Texture } from "@babylonjs/core";
import type { Board } from "../../../../domain/battle/board";
import { WIND } from "./fires";
import { applyLook } from "./particleLook";
import type { ParticleLook } from "./particleLook";

/** Fires burning far off round the board, seen through the fog. */
const FIRES = 4;
/** How far beyond the board's corners they burn, in metres: the nearest and how much further the rest go. */
const BEYOND = 14;
const FURTHER = 10;
/** Their glow hangs this high, and is this wide, in metres. */
const GLOW_HEIGHT = 7;
const GLOW_SIZE = 9;
const GLOW_COLOUR = new Color3(2.2, 0.8, 0.25);
/** The fires stand at angles round the board a golden angle apart, so they never line up. */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const FIRST_ANGLE = 0.9;
/** Each fire's column of smoke: how many puffs at most and how many a second, starting this high above its glow, from this wide. */
const COLUMN = { most: 120, perSecond: 5, rise: 6, spread: 2 } as const;

const SMOKE_COLUMN: ParticleLook = {
  colours: [
    [0, new Color4(0.3, 0.13, 0.06, 0)],
    [0.1, new Color4(0.26, 0.12, 0.06, 0.4)],
    [1, new Color4(0.06, 0.06, 0.07, 0)],
  ],
  sizes: [
    [0, 4],
    [1, 14],
  ],
  life: [14, 20],
  direction: [new Vector3(-0.1, 1, -0.1), new Vector3(0.1, 1, 0.1)],
  speed: [1, 2],
  gravity: new Vector3(WIND.x * 1.5, 0.3, WIND.z * 1.5),
  spin: [0, 0],
  glows: false,
  warm: { cycles: 200, step: 10 },
};

/** Where the far fires burn round a board: beyond its corners, each further off than the last. */
export function distantFireSpots(board: Board): Vector3[] {
  const reach = Math.hypot(board.width, board.depth) / 2 + BEYOND;
  return Array.from({ length: FIRES }, (_, index) => {
    const angle = FIRST_ANGLE + index * GOLDEN_ANGLE;
    const distance = reach + (FURTHER * index) / FIRES;
    return new Vector3(board.width / 2 + Math.cos(angle) * distance, GLOW_HEIGHT, board.depth / 2 + Math.sin(angle) * distance);
  });
}

/** Fires burning far off: a glow through the fog for each, and a column of smoke rising over it. */
export class DistantFires {
  private readonly scene: Scene;
  private readonly spot: Texture;
  private readonly material: StandardMaterial;
  private readonly glow: Mesh;
  private copies: InstancedMesh[] = [];
  private smoke: ParticleSystem | null = null;

  /** `spot`: a soft round spot, shared, not owned. */
  constructor(scene: Scene, spot: Texture) {
    this.scene = scene;
    this.spot = spot;
    this.material = new StandardMaterial("far fire", scene);
    this.material.emissiveTexture = spot;
    this.material.opacityTexture = spot;
    this.material.emissiveColor = GLOW_COLOUR;
    this.material.disableLighting = true;
    this.material.fogEnabled = false;
    this.material.alphaMode = Constants.ALPHA_ADD;
    this.glow = MeshBuilder.CreatePlane("far fire", { size: GLOW_SIZE }, scene);
    this.glow.material = this.material;
    this.glow.billboardMode = Mesh.BILLBOARDMODE_ALL;
    this.glow.isPickable = false;
    this.glow.setEnabled(false);
  }

  /** How many far fires burn now. */
  get count(): number {
    return this.glow.isEnabled() ? this.copies.length + 1 : 0;
  }

  /** Lights the far fires round this board, in place of the last board's. */
  light(board: Board): void {
    this.clear();
    const spots = distantFireSpots(board);
    // The first fire is the glow itself, the rest copies of it: one draw for all.
    const [first, ...rest] = spots;
    this.glow.setEnabled(first !== undefined);
    if (first) this.glow.position.copyFrom(first);
    this.copies = rest.map((spot, index) => {
      const copy = this.glow.createInstance(`far fire ${index + 1}`);
      copy.position.copyFrom(spot);
      copy.billboardMode = Mesh.BILLBOARDMODE_ALL;
      copy.isPickable = false;
      return copy;
    });
    const smoke = new ParticleSystem("far smoke", COLUMN.most * spots.length, this.scene);
    smoke.particleTexture = this.spot;
    smoke.emitter = Vector3.Zero();
    smoke.emitRate = COLUMN.perSecond * spots.length;
    applyLook(smoke, SMOKE_COLUMN);
    smoke.startPositionFunction = (_world, position: Vector3, _particle: Particle) => {
      const spot = spots[Math.floor(Math.random() * spots.length)] as Vector3;
      position.set(spot.x + (Math.random() * 2 - 1) * COLUMN.spread, spot.y + COLUMN.rise + Math.random(), spot.z + (Math.random() * 2 - 1) * COLUMN.spread);
    };
    smoke.start();
    this.smoke = smoke;
  }

  dispose(): void {
    this.clear();
    this.glow.dispose();
    this.material.dispose();
  }

  private clear(): void {
    for (const copy of this.copies) copy.dispose();
    this.copies = [];
    this.glow.setEnabled(false);
    this.smoke?.dispose(false);
    this.smoke = null;
  }
}
