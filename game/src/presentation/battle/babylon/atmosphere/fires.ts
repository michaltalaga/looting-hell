import { Color4, ParticleSystem, Vector3 } from "@babylonjs/core";
import type { Particle, PointLight, Scene, Texture } from "@babylonjs/core";
import type { Glow } from "./boardAtmosphere";
import { applyLook } from "./particleLook";
import type { ParticleLook } from "./particleLook";

/** A fire this wide, in metres, burns at full size (a brazier's); a narrower one (a lantern's) is smaller. */
const FULL_FIRE_WIDTH = 0.7;
/** The wind that bends flames and carries smoke and sparks, in metres a second. */
export const WIND = new Vector3(0.35, 0, 0.12);
/** Where a fire's flames start: within this far of its middle at full size, in metres. */
const FLAME_SPREAD = 0.2;
/** A fire's light, as the scene test lit its braziers: how bright, how far it reaches, and how far above the fire's base it hangs, in metres. */
const FIRE_LIGHT = { brightness: 26, reach: 18, above: 0.5 } as const;
/** How much a light's brightness flickers, as a share of it, and how far it sways, in metres. */
const FLICKER = 0.14;
const SWAY = 0.04;
/** Three waves, at these speeds (radians a second) and weights, make the flicker look unsteady. */
const FLICKER_WAVES: readonly (readonly [number, number])[] = [
  [11, 0.5],
  [23.7, 0.3],
  [5.3, 0.2],
];
const SWAY_SPEEDS = { x: 7, z: 6 } as const;
/** Fires out of step with each other: each one's flicker starts this much later, in radians. */
const PHASE_STEP = 1.7;

/** One kind of a fire's particles: how many at most and how many a second, for one fire at full size, and how they look. */
interface FireParticles {
  readonly most: number;
  readonly perSecond: number;
  readonly look: ParticleLook;
}

const FLAMES: FireParticles = {
  most: 220,
  perSecond: 120,
  look: {
    colours: [
      [0, new Color4(1.9, 1.3, 0.55, 0)],
      [0.12, new Color4(1.9, 1.2, 0.45, 0.9)],
      [0.45, new Color4(1.6, 0.6, 0.12, 0.7)],
      [1, new Color4(0.4, 0.05, 0, 0)],
    ],
    sizes: [
      [0, 0.3, 0.42],
      [0.5, 0.26, 0.36],
      [1, 0.08],
    ],
    life: [0.3, 0.65],
    direction: [new Vector3(-0.15, 1, -0.15), new Vector3(0.15, 1, 0.15)],
    speed: [0.6, 1.3],
    gravity: new Vector3(WIND.x * 0.5, 1.4, WIND.z * 0.5),
    glows: true,
  },
};

const SPARKS: FireParticles = {
  most: 70,
  perSecond: 14,
  look: {
    colour: { first: new Color4(3, 1.4, 0.4, 1), second: new Color4(2.5, 0.8, 0.2, 1), dead: new Color4(1, 0.2, 0, 0) },
    size: [0.025, 0.055],
    life: [1, 2.6],
    direction: [new Vector3(-0.6, 1, -0.6), new Vector3(0.6, 1, 0.6)],
    speed: [0.6, 1.6],
    gravity: new Vector3(WIND.x * 0.8, 0.45, WIND.z * 0.8),
    glows: true,
    streaks: true,
  },
};

const SMOKE: FireParticles = {
  most: 60,
  perSecond: 8,
  look: {
    colours: [
      [0, new Color4(0.13, 0.11, 0.1, 0)],
      [0.15, new Color4(0.12, 0.11, 0.1, 0.32)],
      [1, new Color4(0.06, 0.06, 0.06, 0)],
    ],
    sizes: [
      [0, 0.4],
      [1, 2.4],
    ],
    life: [3, 5.5],
    direction: [new Vector3(-0.1, 1, -0.1), new Vector3(0.1, 1, 0.1)],
    speed: [0.4, 0.8],
    gravity: new Vector3(WIND.x, 0.25, WIND.z),
    spin: [-0.4, 0.4],
    glows: false,
  },
};
/** Smoke starts this far above the flames' base, at full size, in metres, from a narrower spot. */
const SMOKE_START = 0.6;
const SMOKE_NARROWING = 0.75;

/** One kind of prop's fires: all of them drawn by the same few particle systems. */
interface FireGroup {
  readonly spots: readonly Vector3[];
  readonly scale: number;
}

/** A light that flickers: how bright it was made, and where it hangs. */
interface Flicker {
  readonly light: PointLight;
  readonly brightness: number;
  readonly hangs: Vector3;
  readonly phase: number;
}

/** Fire, sparks and smoke on the board's glowing props, and their lights flickering with them. */
export class Fires {
  private readonly scene: Scene;
  private readonly spot: Texture;
  private readonly flame: Texture;
  private readonly systems: ParticleSystem[] = [];
  private readonly flickers: Flicker[] = [];
  private time = 0;

  /** `spot`: a soft round spot for sparks and smoke; `flame`: an upright teardrop. Both are shared, not owned. */
  constructor(scene: Scene, spot: Texture, flame: Texture) {
    this.scene = scene;
    this.spot = spot;
    this.flame = flame;
  }

  /** How many particle systems burn now: a few for each kind of glowing prop, however many there are. */
  get systemCount(): number {
    return this.systems.length;
  }

  /** Lights these glows' fires, in place of those burning before: their lights burn as bright as fire, and flicker. What shines without burning keeps its steady light. */
  light(glows: readonly Glow[]): void {
    this.clear();
    const burning = glows.filter(({ width }) => width > 0);
    for (const group of groupsOf(burning)) this.burn(group);
    burning.forEach((glow, index) => {
      if (!glow.light) return;
      const scale = fireScale(glow.width);
      const hangs = glow.at.add(new Vector3(0, FIRE_LIGHT.above * scale, 0));
      const brightness = FIRE_LIGHT.brightness * scale;
      glow.light.range = FIRE_LIGHT.reach * scale;
      glow.light.intensity = brightness;
      glow.light.position.copyFrom(hangs);
      this.flickers.push({ light: glow.light, brightness, hangs, phase: index * PHASE_STEP });
    });
  }

  update(seconds: number): void {
    this.time += seconds;
    const time = this.time;
    for (const { light, brightness, hangs, phase } of this.flickers) {
      const wave = FLICKER_WAVES.reduce((sum, [speed, weight], index) => sum + Math.sin(time * speed + phase * (index + 1)) * weight, 0);
      light.intensity = brightness * (1 - FLICKER + FLICKER * wave);
      light.position.set(hangs.x + Math.sin(time * SWAY_SPEEDS.x + phase) * SWAY, hangs.y + wave * SWAY, hangs.z + Math.cos(time * SWAY_SPEEDS.z + phase) * SWAY);
    }
  }

  dispose(): void {
    this.clear();
  }

  private clear(): void {
    for (const system of this.systems.splice(0)) system.dispose(false);
    this.flickers.splice(0);
  }

  private burn(group: FireGroup): void {
    const { spots, scale } = group;
    const flames = this.system("flames", FLAMES, spots, scale, FLAME_SPREAD * scale, 0);
    flames.particleTexture = this.flame;
    const sparks = this.system("sparks", SPARKS, spots, scale, FLAME_SPREAD, 0);
    const smoke = this.system("smoke", SMOKE, spots, scale, FLAME_SPREAD * SMOKE_NARROWING, SMOKE_START * scale);
    for (const system of [flames, sparks, smoke]) system.start();
  }

  /** A particle system whose particles start at one of these spots, picked at random, within `spread` of it and `rise` above it. */
  private system(name: string, kind: FireParticles, spots: readonly Vector3[], scale: number, spread: number, rise: number): ParticleSystem {
    const system = new ParticleSystem(`fire ${name} ${this.systems.length}`, Math.ceil(kind.most * spots.length * scale), this.scene);
    system.particleTexture = this.spot;
    system.emitter = Vector3.Zero();
    system.emitRate = kind.perSecond * spots.length * scale;
    applyLook(system, kind.look, scale);
    system.startPositionFunction = (_world, position: Vector3, _particle: Particle) => {
      const spot = spots[Math.floor(Math.random() * spots.length)] as Vector3;
      position.set(spot.x + (Math.random() * 2 - 1) * spread, spot.y + rise + Math.random() * spread * 0.25, spot.z + (Math.random() * 2 - 1) * spread);
    };
    this.systems.push(system);
    return system;
  }
}

/** Fires grouped by their prop and size: a group's fires are all alike. */
function groupsOf(glows: readonly Glow[]): FireGroup[] {
  const byProp = new Map<string, { spots: Vector3[]; width: number }>();
  for (const glow of glows) {
    const alike = `${glow.propId} ${glow.width}`;
    const group = byProp.get(alike) ?? { spots: [], width: glow.width };
    group.spots.push(glow.at);
    byProp.set(alike, group);
  }
  return [...byProp.values()].map(({ spots, width }) => ({ spots, scale: fireScale(width) }));
}

/** How big a fire a prop this wide burns, as a share of a full one. */
function fireScale(width: number): number {
  return Math.min(1, width / FULL_FIRE_WIDTH);
}
