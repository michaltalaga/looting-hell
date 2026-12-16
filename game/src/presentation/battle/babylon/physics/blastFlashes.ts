import { Color4, ParticleSystem, Vector3 } from "@babylonjs/core";
import type { BaseTexture, Scene } from "@babylonjs/core";
import type { Spot } from "./blastPlan.ts";

/** One blast's fire and smoke: a single burst of particles that clears itself away, keeping the texture it shares. */
const PARTICLES = 260;
const BURST_RADIUS = 0.6;
const SHORTEST_LIFE = 0.25;
const LONGEST_LIFE = 1.4;
const SMALLEST = 0.3;
const LARGEST = 1.6;
const SLOWEST = 3;
const FASTEST = 11;
/** Seconds before the burst's particle system is taken away. */
const LASTS = 1.6;
const RISE = new Vector3(0, 2.5, 0);
const FIRE = new Color4(1, 0.72, 0.3, 1);
const EMBER = new Color4(0.9, 0.3, 0.08, 0.9);
const SMOKE = new Color4(0.12, 0.1, 0.09, 0);

/** Bursts of fire and smoke where bombs go off. */
export class BlastFlashes {
  private readonly scene: Scene;
  private readonly texture: BaseTexture;
  private bursts = 0;

  /** `texture`: a soft round spot, drawn once and shared by every burst. */
  constructor(scene: Scene, texture: BaseTexture) {
    this.scene = scene;
    this.texture = texture;
  }

  at(spot: Spot): ParticleSystem {
    const burst = new ParticleSystem(`blast-${this.bursts++}`, PARTICLES, this.scene);
    burst.particleTexture = this.texture;
    burst.emitter = new Vector3(spot.x, BURST_RADIUS, spot.z);
    burst.createSphereEmitter(BURST_RADIUS);
    burst.manualEmitCount = PARTICLES;
    burst.minLifeTime = SHORTEST_LIFE;
    burst.maxLifeTime = LONGEST_LIFE;
    burst.minSize = SMALLEST;
    burst.maxSize = LARGEST;
    burst.minEmitPower = SLOWEST;
    burst.maxEmitPower = FASTEST;
    burst.gravity = RISE;
    burst.color1 = FIRE;
    burst.color2 = EMBER;
    burst.colorDead = SMOKE;
    burst.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    burst.targetStopDuration = LASTS;
    // Babylon's own disposeOnStop would dispose the texture every burst shares, and the bursts after it would show nothing.
    burst.onAnimationEnd = () => this.scene.onAfterRenderObservable.addOnce(() => burst.dispose(false));
    burst.start();
    return burst;
  }
}
