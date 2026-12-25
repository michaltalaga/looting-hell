import { Color4, ParticleSystem, Vector3 } from "@babylonjs/core";
import type { Scene, Texture } from "@babylonjs/core";
import { applyLook } from "../../battle/babylon/atmosphere/particleLook";
import type { ParticleLook } from "../../battle/babylon/atmosphere/particleLook";

/** Something that fills part of the camp's air: how it looks, the box it starts in round its middle, how many at most and how many a second. */
interface Drift {
  readonly name: string;
  readonly look: ParticleLook;
  readonly box: Vector3;
  readonly most: number;
  readonly perSecond: number;
}

/** The wind blows out of the gate and down the road, toward the viewer. */
const FROM_THE_GATE = new Vector3(0.05, 0, -0.5);

/** Embers blown out of the gate. */
const EMBERS: Drift = {
  name: "camp embers",
  box: new Vector3(3.5, 2.5, 2),
  most: 220,
  perSecond: 18,
  look: {
    colours: [[0, new Color4(1.8, 0.4, 0.08, 0)], [0.08, new Color4(2, 0.5, 0.1, 1)], [0.7, new Color4(1.5, 0.25, 0.04, 0.8)], [1, new Color4(0.5, 0.05, 0, 0)]],
    size: [0.07, 0.17],
    life: [7, 12],
    direction: [new Vector3(-0.5, 0.5, -1), new Vector3(0.5, 1, -0.5)],
    speed: [1.4, 3.4],
    gravity: FROM_THE_GATE,
    glows: true,
    warm: { cycles: 120, step: 5 },
  },
};
/** Ash falling where the band gathers. */
const ASH: Drift = {
  name: "camp ash",
  box: new Vector3(17, 1, 12),
  most: 260,
  perSecond: 16,
  look: {
    colour: { first: new Color4(0.62, 0.58, 0.55, 0.7), second: new Color4(0.42, 0.38, 0.36, 0.6), dead: new Color4(0.4, 0.4, 0.4, 0) },
    size: [0.02, 0.05],
    life: [12, 17],
    direction: [new Vector3(-0.15, -1, -0.15), new Vector3(0.15, -1, 0.15)],
    speed: [0.3, 0.6],
    gravity: FROM_THE_GATE.scale(0.1),
    glows: false,
    warm: { cycles: 200, step: 5 },
  },
};
/** How high over the band the ash starts, in metres. */
const ASH_FROM = 9;

/** What drifts through the camp: embers from the gate's mouth, ash over the band. `spot`: a soft round spot, shared, not owned. */
export function fillAir(scene: Scene, spot: Texture, gateMouth: Vector3): void {
  drifting(scene, spot, EMBERS, gateMouth);
  drifting(scene, spot, ASH, new Vector3(0, ASH_FROM, 0));
}

function drifting(scene: Scene, spot: Texture, { name, look, box, most, perSecond }: Drift, middle: Vector3): void {
  const system = new ParticleSystem(name, most, scene);
  system.particleTexture = spot;
  system.emitRate = perSecond;
  applyLook(system, look);
  system.emitter = middle;
  system.minEmitBox = box.negate();
  system.maxEmitBox = box;
  system.start();
}
