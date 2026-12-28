import type { Scene, Texture } from "@babylonjs/core";
import { Color4, ParticleSystem, Vector3 } from "@babylonjs/core";
import type { BoardPicture } from "../../../../application/view/battle/boardPicture";
import { WIND } from "../../windOverBoard";
import type { ParticleLook } from "./particleLook";
import { applyLook } from "./particleLook";

/** How deep the layer is that embers start in, and how far round the board it reaches, in metres. */
const DEPTH = 14;
const MARGIN = 14;
/** How many there are at most, and how many a second. */
const MOST = 100;
const PER_SECOND = 9;

const EMBERS: ParticleLook = {
  colours: [
    [0, new Color4(1.6, 0.5, 0.1, 0)],
    [0.1, new Color4(1.8, 0.7, 0.18, 0.95)],
    [0.7, new Color4(1.4, 0.35, 0.06, 0.8)],
    [1, new Color4(0.5, 0.05, 0, 0)],
  ],
  size: [0.04, 0.1],
  life: [6, 10],
  direction: [new Vector3(-0.35, 1, -0.35), new Vector3(0.35, 1, 0.35)],
  speed: [0.9, 1.6],
  gravity: new Vector3(WIND.x * 0.3, 0.04, WIND.z * 0.3),
  glows: true,
  warm: { cycles: 200, step: 5 },
};

/** The furthest an ember rises before it dies, in metres. They start this far under the ground, so none comes up over the board, where the player sees no fire it could be from. */
const HIGHEST_RISE = EMBERS.speed[1] * EMBERS.life[1] + (EMBERS.gravity.y * EMBERS.life[1] ** 2) / 2;

/** Embers rising in the depths round the board, from Hell's fires far below. */
export class RisingEmbers {
  private readonly scene: Scene;
  private readonly spot: Texture;
  private system: ParticleSystem | null = null;

  /** `spot`: a soft round spot, shared, not owned. */
  constructor(scene: Scene, spot: Texture) {
    this.scene = scene;
    this.spot = spot;
  }

  /** Sends them up under this board and past its edges, in place of the last board's. */
  rise(board: BoardPicture): void {
    this.dispose();
    const system = new ParticleSystem("embers", MOST, this.scene);
    system.particleTexture = this.spot;
    system.emitRate = PER_SECOND;
    applyLook(system, EMBERS);
    system.emitter = new Vector3(board.width / 2, -HIGHEST_RISE, board.depth / 2);
    system.minEmitBox = new Vector3(-board.width / 2 - MARGIN, -DEPTH, -board.depth / 2 - MARGIN);
    system.maxEmitBox = new Vector3(board.width / 2 + MARGIN, 0, board.depth / 2 + MARGIN);
    system.start();
    this.system = system;
  }

  dispose(): void {
    // The spot is shared: it stays.
    this.system?.dispose(false);
    this.system = null;
  }
}
