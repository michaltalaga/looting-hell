import { Color4, ParticleSystem, Vector3 } from "@babylonjs/core";
import type { Scene, Texture } from "@babylonjs/core";
import { applyLook } from "../../../battle/babylon/atmosphere/particleLook";
import type { ParticleLook } from "../../../battle/babylon/atmosphere/particleLook";

/** Dust that hangs where something heavy landed, and drifts down the road with the wind. */
const LOOK: ParticleLook = {
  colours: [[0, new Color4(0.2, 0.15, 0.12, 0)], [0.12, new Color4(0.2, 0.15, 0.12, 0.34)], [0.5, new Color4(0.17, 0.13, 0.11, 0.2)], [1, new Color4(0.14, 0.11, 0.1, 0)]],
  sizes: [[0, 0.25, 0.5], [0.3, 0.8, 1.3], [1, 1.5, 2.4]],
  life: [0.9, 2.2],
  direction: [new Vector3(-0.7, 0.15, -0.7), new Vector3(0.7, 0.6, 0.7)],
  speed: [0.3, 1],
  gravity: new Vector3(0, 0.05, -0.25),
  spin: [-0.5, 0.5],
  glows: false,
};
/** So many puffs for each metre of what landed, and at most so many at once; how far off its middle they rise, as a share of its width. */
const PUFFS = { each: 3, most: 260, spread: 0.45 } as const;

/** Soft dust in ordinary 3D. `spot`: a soft round spot, shared, not owned. */
export class SoftDust {
  private readonly system: ParticleSystem;
  /** Where the puffs that rise with the next picture start. */
  private rising: Vector3[] = [];

  constructor(scene: Scene, spot: Texture) {
    const system = new ParticleSystem("camp dust", PUFFS.most, scene);
    system.particleTexture = spot;
    applyLook(system, LOOK);
    system.emitter = Vector3.Zero();
    system.manualEmitCount = 0;
    system.startPositionFunction = (_world, position) => position.copyFrom(this.rising.shift() ?? system.emitter as Vector3);
    system.start();
    this.system = system;
  }

  /** Something this wide, in metres, struck the ground here. */
  strike(at: Vector3, wide: number): void {
    const aside = () => (Math.random() * 2 - 1) * wide * PUFFS.spread;
    for (let puff = 0; puff < Math.ceil(wide * PUFFS.each); puff += 1) this.rising.push(at.add(new Vector3(aside(), 0, aside())));
    this.system.manualEmitCount = this.rising.length;
  }
}
