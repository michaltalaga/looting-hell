import { Color4, ParticleSystem, Vector3 } from "@babylonjs/core";
import type { Scene, Texture } from "@babylonjs/core";
import type { Board } from "../../../../domain/battle/board";
import { WIND } from "./fires";
import { applyLook } from "./particleLook";
import type { ParticleLook } from "./particleLook";

/** Ash falls from this high, in metres, over the board and this far round it. */
const ASH_HEIGHT = 12;
const ASH_MARGIN = 6;
/** Ash and mist, each for every square metre they cover: how many at most, and how many a second. */
const ASH_PER_SQUARE_METRE = { most: 1.9, perSecond: 0.08 } as const;
const MIST_PER_SQUARE_METRE = { most: 0.18, perSecond: 0.0069 } as const;
/** Mist lies this low over the ground, up to this high, in metres. */
const MIST_LOW = 0.35;
const MIST_DEPTH = 0.8;

const ASH: ParticleLook = {
  colour: { first: new Color4(0.78, 0.75, 0.72, 0.85), second: new Color4(0.55, 0.53, 0.5, 0.7), dead: new Color4(0.5, 0.5, 0.5, 0) },
  size: [0.02, 0.055],
  life: [14, 20],
  direction: [new Vector3(-0.15, -1, -0.15), new Vector3(0.15, -1, 0.15)],
  speed: [0.25, 0.5],
  gravity: new Vector3(WIND.x, -0.12, WIND.z),
  spin: [-3, 3],
  glows: false,
  warm: { cycles: 300, step: 10 },
};

const MIST: ParticleLook = {
  colours: [
    [0, new Color4(0.45, 0.5, 0.62, 0)],
    [0.3, new Color4(0.45, 0.5, 0.62, 0.055)],
    [0.7, new Color4(0.4, 0.45, 0.56, 0.05)],
    [1, new Color4(0.35, 0.4, 0.5, 0)],
  ],
  size: [5, 10],
  life: [18, 26],
  direction: [new Vector3(-0.2, 0.01, -0.1), new Vector3(0.2, 0.04, 0.1)],
  speed: [0.1, 0.3],
  gravity: new Vector3(WIND.x * 0.4, 0, WIND.z * 0.4),
  spin: [-0.05, 0.05],
  glows: false,
  warm: { cycles: 300, step: 8 },
};

/** Ash drifting down over the board and mist creeping along its ground, both carried by the wind. */
export class DriftingAir {
  private readonly scene: Scene;
  private readonly spot: Texture;
  private readonly systems: ParticleSystem[] = [];

  /** `spot`: a soft round spot, shared, not owned. */
  constructor(scene: Scene, spot: Texture) {
    this.scene = scene;
    this.spot = spot;
  }

  get systemCount(): number {
    return this.systems.length;
  }

  /** Fills the air over this board, in place of the last board's. */
  fill(board: Board): void {
    this.clear();
    const middle = new Vector3(board.width / 2, 0, board.depth / 2);
    const ashArea = (board.width + ASH_MARGIN * 2) * (board.depth + ASH_MARGIN * 2);
    const ash = this.system("ash", ASH, ashArea * ASH_PER_SQUARE_METRE.most, ashArea * ASH_PER_SQUARE_METRE.perSecond);
    ash.emitter = middle.add(new Vector3(0, ASH_HEIGHT, 0));
    ash.minEmitBox = new Vector3(-board.width / 2 - ASH_MARGIN, 0, -board.depth / 2 - ASH_MARGIN);
    ash.maxEmitBox = new Vector3(board.width / 2 + ASH_MARGIN, ASH_MARGIN / 2, board.depth / 2 + ASH_MARGIN);
    const mistArea = board.width * board.depth;
    const mist = this.system("mist", MIST, mistArea * MIST_PER_SQUARE_METRE.most, mistArea * MIST_PER_SQUARE_METRE.perSecond);
    mist.emitter = middle.add(new Vector3(0, MIST_LOW, 0));
    mist.minEmitBox = new Vector3(-board.width / 2, 0, -board.depth / 2);
    mist.maxEmitBox = new Vector3(board.width / 2, MIST_DEPTH, board.depth / 2);
    for (const system of this.systems) system.start();
  }

  dispose(): void {
    this.clear();
  }

  private clear(): void {
    for (const system of this.systems.splice(0)) system.dispose(false);
  }

  private system(name: string, look: ParticleLook, most: number, perSecond: number): ParticleSystem {
    const system = new ParticleSystem(name, Math.ceil(most), this.scene);
    system.particleTexture = this.spot;
    system.emitRate = perSecond;
    applyLook(system, look);
    this.systems.push(system);
    return system;
  }
}
