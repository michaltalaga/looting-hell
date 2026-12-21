import { Color3, Color4, CreateCylinder, CreateDisc, CreateIcoSphere, ParticleSystem, PointLight, Quaternion, StandardMaterial, Vector3 } from "@babylonjs/core";
import type { Scene, Texture } from "@babylonjs/core";
import { WIND } from "../../battle/babylon/atmosphere/fires";
import { applyLook } from "../../battle/babylon/atmosphere/particleLook";
import type { ParticleLook } from "../../battle/babylon/atmosphere/particleLook";
import { softSpot } from "../../battle/babylon/atmosphere/softSpots";
import { lickingFlames } from "./campFlames";

/**
 * The ring of stones round the fire: how many, how far out from its middle and how big each is, in metres, how flat,
 * how much wider and taller than that one may be than another, as a share, and how far from evenly spaced, as a share of the gap.
 */
const STONES = { count: 11, ring: 1.15, size: [0.2, 0.3], squash: 0.6, wider: 0.5, taller: 0.4, scatter: 0.4 } as const;
/**
 * The logs leaning together over the embers: how many, how long and thick, how far out their feet stand and how high
 * their tops meet, in metres, and how far from evenly spaced, as a share of the gap.
 */
const LOGS = { count: 5, length: 1.5, thickness: 0.2, feet: 0.8, tops: 0.85, scatter: 0.3 } as const;
/** The bed of embers under the logs: how far it reaches, and how far over the ground it lies. */
const EMBERS = { radius: 1, lift: 0.04 } as const;
/** How round a log or a stone is drawn: sides round a log, and how finely a stone is cut. */
const LOG_SIDES = 7;
const STONE_DETAIL = 1;
const COLOURS = {
  stone: new Color3(0.3, 0.27, 0.25),
  log: new Color3(0.2, 0.12, 0.08),
  embers: new Color3(1, 0.55, 0.15),
  light: new Color3(1, 0.55, 0.2),
} as const;
/** The fire's light: how bright at its lowest and highest, how far it reaches and how high over the embers it hangs, in metres. */
const FIRE_LIGHT = { low: 1.7, high: 2.5, range: 24, above: 1.5 } as const;
/** Three waves, at these speeds (radians a second) and weights, make the flicker look unsteady; the light sways this far, in metres. */
const FLICKER_WAVES: readonly (readonly [number, number])[] = [
  [11, 0.5],
  [23.7, 0.3],
  [5.3, 0.2],
];
const SWAY = 0.08;
const SWAY_SPEEDS = { x: 7, z: 6 } as const;
/** How much the embers dim and brighten with the flames, as a share of their glow. */
const EMBER_FLICKER = 0.25;
const MS_PER_SECOND = 1000;

/** One kind of the fire's particles: how many at most and how many a second, where they start (how wide a square, how high) and how they look. */
interface FireParticles {
  readonly most: number;
  readonly perSecond: number;
  readonly spread: number;
  readonly rise: number;
  readonly look: ParticleLook;
}

/** Sparks flying up out of the flames, high over the camp. */
const SPARKS: FireParticles = {
  most: 160,
  perSecond: 30,
  spread: 0.5,
  rise: 0.4,
  look: {
    colour: { first: new Color4(1, 0.65, 0.25, 1), second: new Color4(1, 0.45, 0.1, 1), dead: new Color4(0.6, 0.1, 0, 0) },
    size: [0.07, 0.13],
    life: [1.4, 3.2],
    direction: [new Vector3(-0.7, 1, -0.7), new Vector3(0.7, 1, 0.7)],
    speed: [1.4, 3.2],
    gravity: new Vector3(WIND.x * 1.2, 0.6, WIND.z * 1.2),
    glows: true,
    streaks: true,
    warm: { cycles: 60, step: 4 },
  },
};

/** A column of smoke, drifting with the wind as it climbs. */
const SMOKE: FireParticles = {
  most: 120,
  perSecond: 12,
  spread: 0.35,
  rise: 1.5,
  look: {
    colours: [
      [0, new Color4(0.3, 0.26, 0.24, 0)],
      [0.15, new Color4(0.3, 0.26, 0.24, 0.22)],
      [1, new Color4(0.22, 0.2, 0.2, 0)],
    ],
    sizes: [
      [0, 0.9],
      [1, 5.5],
    ],
    life: [4, 7],
    direction: [new Vector3(-0.1, 1, -0.1), new Vector3(0.1, 1, 0.1)],
    speed: [0.9, 1.5],
    gravity: new Vector3(WIND.x * 1.6, 0.3, WIND.z * 1.6),
    spin: [-0.4, 0.4],
    glows: false,
    warm: { cycles: 120, step: 8 },
  },
};

/**
 * The camp's fire at `at` on the ground: logs leaning together on a bed of embers in a ring of stones, flames, sparks and
 * smoke rising from them, and a light that flickers with the flames. It lives as long as the scene.
 */
export function lightCampFire(scene: Scene, at: Vector3): void {
  stones(scene, at);
  logs(scene, at);
  const embers = emberBed(scene, at);
  const light = new PointLight("camp-fire-light", at.add(new Vector3(0, FIRE_LIGHT.above, 0)), scene);
  light.diffuse = COLOURS.light;
  light.range = FIRE_LIGHT.range;
  scene.onBeforeRenderObservable.add(() => {
    const seconds = performance.now() / MS_PER_SECOND;
    const wave = FLICKER_WAVES.reduce((sum, [speed, weight]) => sum + Math.sin(seconds * speed) * weight, 0);
    const strength = (wave + 1) / 2;
    light.intensity = FIRE_LIGHT.low + (FIRE_LIGHT.high - FIRE_LIGHT.low) * strength;
    light.position.set(at.x + Math.sin(seconds * SWAY_SPEEDS.x) * SWAY, at.y + FIRE_LIGHT.above + wave * SWAY, at.z + Math.cos(seconds * SWAY_SPEEDS.z) * SWAY);
    COLOURS.embers.scaleToRef(1 - EMBER_FLICKER + EMBER_FLICKER * strength, embers.emissiveColor);
  });
  lickingFlames(scene, at);
  burn(scene, "sparks", SPARKS, at, softSpot(scene));
  burn(scene, "smoke", SMOKE, at, softSpot(scene));
}

/** Stones round the fire, each its own size and turn: one stone drawn many times. */
function stones(scene: Scene, at: Vector3): void {
  const stone = CreateIcoSphere("camp-fire-stone", { radius: 1, subdivisions: STONE_DETAIL, flat: true }, scene);
  stone.material = plain(scene, "camp-fire-stone", COLOURS.stone);
  stone.isPickable = false;
  for (let index = 0; index < STONES.count; index += 1) {
    const placed = index === 0 ? stone : stone.createInstance(`camp-fire-stone-${index}`);
    const angle = ((index + variation(index, 1) * STONES.scatter) / STONES.count) * Math.PI * 2;
    const size = STONES.size[0] + (STONES.size[1] - STONES.size[0]) * variation(index, 2);
    placed.scaling.set(size * (1 + variation(index, 3) * STONES.wider), size * STONES.squash * (1 + variation(index, 6) * STONES.taller), size);
    placed.position.set(at.x + Math.cos(angle) * STONES.ring, at.y + size * STONES.squash * 0.5, at.z + Math.sin(angle) * STONES.ring);
    placed.rotation.y = angle + variation(index, 4);
  }
}

/** Logs leaning together, their feet in a ring and their tops meeting over the middle: one log drawn many times. */
function logs(scene: Scene, at: Vector3): void {
  const log = CreateCylinder("camp-fire-log", { height: LOGS.length, diameter: LOGS.thickness, tessellation: LOG_SIDES }, scene);
  log.material = plain(scene, "camp-fire-log", COLOURS.log);
  log.isPickable = false;
  for (let index = 0; index < LOGS.count; index += 1) {
    const placed = index === 0 ? log : log.createInstance(`camp-fire-log-${index}`);
    const angle = ((index + variation(index, 5) * LOGS.scatter) / LOGS.count) * Math.PI * 2;
    const foot = new Vector3(Math.cos(angle) * LOGS.feet, 0, Math.sin(angle) * LOGS.feet);
    const along = new Vector3(-foot.x, LOGS.tops, -foot.z).normalize();
    placed.rotationQuaternion = Quaternion.FromUnitVectorsToRef(Vector3.Up(), along, new Quaternion());
    placed.position = at.add(foot).add(along.scale(LOGS.length / 2));
  }
}

/** A round glow of embers under the logs, brightest in its middle. */
function emberBed(scene: Scene, at: Vector3): StandardMaterial {
  const bed = CreateDisc("camp-fire-embers", { radius: EMBERS.radius, tessellation: 24 }, scene);
  bed.rotation.x = Math.PI / 2;
  bed.position = at.add(new Vector3(0, EMBERS.lift, 0));
  bed.isPickable = false;
  const glow = new StandardMaterial("camp-fire-embers", scene);
  glow.disableLighting = true;
  glow.emissiveColor = COLOURS.embers.clone();
  glow.opacityTexture = softSpot(scene);
  bed.material = glow;
  return glow;
}

/** A particle system of this kind rising from the fire, burning from the first frame on. */
function burn(scene: Scene, name: string, kind: FireParticles, at: Vector3, texture: Texture): ParticleSystem {
  const system = new ParticleSystem(`camp-fire-${name}`, kind.most, scene);
  system.particleTexture = texture;
  system.emitter = at.add(new Vector3(0, kind.rise, 0));
  system.minEmitBox = new Vector3(-kind.spread, 0, -kind.spread);
  system.maxEmitBox = new Vector3(kind.spread, 0, kind.spread);
  system.emitRate = kind.perSecond;
  applyLook(system, kind.look);
  system.start();
  return system;
}

function plain(scene: Scene, name: string, colour: Color3): StandardMaterial {
  const material = new StandardMaterial(name, scene);
  material.diffuseColor = colour;
  material.specularColor = Color3.Black();
  return material;
}

/** A number from 0 to 1 that differs from one stone or log to the next, the same every time: no two alike, and no randomness to fix in tests. */
function variation(index: number, salt: number): number {
  const wave = Math.sin(index * 12.9898 + salt * 78.233) * 43_758.5453;
  return wave - Math.floor(wave);
}
