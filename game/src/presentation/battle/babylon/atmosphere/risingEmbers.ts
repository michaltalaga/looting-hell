import { Color4, ParticleSystem, Vector3 } from "@babylonjs/core";
import type { Scene, Texture } from "@babylonjs/core";
import type { Board } from "../../../../domain/battle/board";
import { WIND } from "./fires";
import { applyLook } from "./particleLook";
import type { ParticleLook } from "./particleLook";

/** Embers start within this depth under the board, and this far round it, in metres. */
const DEPTH = 14;
const MARGIN = 14;
/** How many there are at most, and how many a second. */
const MOST = 260;
const PER_SECOND = 18;

const EMBERS: ParticleLook = {
  colours: [
    [0, new Color4(1.6, 0.5, 0.1, 0)],
    [0.1, new Color4(1.8, 0.7, 0.18, 0.95)],
    [0.7, new Color4(1.4, 0.35, 0.06, 0.8)],
    [1, new Color4(0.5, 0.05, 0, 0)],
  ],
  size: [0.04, 0.1],
  life: [9, 15],
  direction: [new Vector3(-0.35, 1, -0.35), new Vector3(0.35, 1, 0.35)],
  speed: [0.9, 2],
  gravity: new Vector3(WIND.x * 0.3, 0.04, WIND.z * 0.3),
  glows: true,
  warm: { cycles: 200, step: 5 },
};

/** Embers rising out of the depths, past the board and over it. */
export class RisingEmbers {
  private readonly scene: Scene;
  private readonly spot: Texture;
  private system: ParticleSystem | null = null;

  /** `spot`: a soft round spot, shared, not owned. */
  constructor(scene: Scene, spot: Texture) {
    this.scene = scene;
    this.spot = spot;
  }

  /** Sends them up round this board, in place of the last board's. */
  rise(board: Board): void {
    this.dispose();
    const system = new ParticleSystem("embers", MOST, this.scene);
    system.particleTexture = this.spot;
    system.emitRate = PER_SECOND;
    applyLook(system, EMBERS);
    system.emitter = new Vector3(board.width / 2, -DEPTH, board.depth / 2);
    system.minEmitBox = new Vector3(-board.width / 2 - MARGIN, 0, -board.depth / 2 - MARGIN);
    system.maxEmitBox = new Vector3(board.width / 2 + MARGIN, DEPTH, board.depth / 2 + MARGIN);
    system.start();
    this.system = system;
  }

  dispose(): void {
    // The spot is shared: it stays.
    this.system?.dispose(false);
    this.system = null;
  }
}
