import { ParticleSystem } from "@babylonjs/core";
import type { Color4, Vector3 } from "@babylonjs/core";

/** A range of values, lowest first; each particle gets one at random. */
export type Range = readonly [number, number];

/**
 * How a kind of particle looks and moves: its colours and sizes over its life (as gradients, or as a range), how long
 * it lives, where it heads and how fast, and how it is blended. Sizes are at full size; `applyLook` scales them.
 */
export interface ParticleLook {
  /** Colour by share of life (0 to 1); or else a colour at random between two, fading to `dead`. */
  readonly colours?: readonly (readonly [number, Color4])[];
  readonly colour?: { readonly first: Color4; readonly second: Color4; readonly dead: Color4 };
  /** Size by share of life, at random between two sizes; or else a size at random. */
  readonly sizes?: readonly (readonly [number, number, number?])[];
  readonly size?: Range;
  /** Seconds. */
  readonly life: Range;
  readonly direction: readonly [Vector3, Vector3];
  /** Starting speed, in metres a second. */
  readonly speed: Range;
  /** Pull on every particle, in metres a second squared: up for flames and smoke, down for ash. */
  readonly gravity: Vector3;
  /** Turning speed, in radians a second; turned particles also start at a random angle. */
  readonly spin?: Range;
  readonly glows: boolean;
  /** Drawn as streaks along the way they fly, as sparks are. */
  readonly streaks?: boolean;
  /** Seconds of life run before the first frame, so the air is already full. */
  readonly warm?: { readonly cycles: number; readonly step: number };
}

/** Gives a particle system this look, its sizes times `scale`. */
export function applyLook(system: ParticleSystem, look: ParticleLook, scale = 1): void {
  for (const [at, colour] of look.colours ?? []) system.addColorGradient(at, colour);
  if (look.colour) {
    system.color1 = look.colour.first;
    system.color2 = look.colour.second;
    system.colorDead = look.colour.dead;
  }
  for (const [at, size, otherSize] of look.sizes ?? []) system.addSizeGradient(at, size * scale, otherSize === undefined ? undefined : otherSize * scale);
  if (look.size) [system.minSize, system.maxSize] = [look.size[0] * scale, look.size[1] * scale];
  [system.minLifeTime, system.maxLifeTime] = look.life;
  [system.direction1, system.direction2] = look.direction;
  [system.minEmitPower, system.maxEmitPower] = look.speed;
  system.gravity = look.gravity;
  if (look.spin) {
    [system.minAngularSpeed, system.maxAngularSpeed] = look.spin;
    system.minInitialRotation = 0;
    system.maxInitialRotation = Math.PI * 2;
  }
  system.blendMode = look.glows ? ParticleSystem.BLENDMODE_ADD : ParticleSystem.BLENDMODE_STANDARD;
  if (look.streaks) system.billboardMode = ParticleSystem.BILLBOARDMODE_STRETCHED;
  if (look.warm) {
    system.preWarmCycles = look.warm.cycles;
    system.preWarmStepOffset = look.warm.step;
  }
}
