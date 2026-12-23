// Procedural surfaces, ported from the scene test (prototypes/scene-test). Each sampler gives the height
// and colour (sRGB, 0 to 1) at a point (u, v) of a square texture that tiles; v grows up the surface.

import type { Cells } from "./noise.ts";
import { fbm, hash2, lerp, seededStream, smoothstep, stretchedFbm, voronoi } from "./noise.ts";
import { strands } from "./strands.ts";

export interface Sample {
  height: number;
  r: number;
  g: number;
  b: number;
}

export type Sampler = (u: number, v: number, sample: Sample) => void;

/** Wet cobblestones with mud in the gaps, and a few puddles. */
export function cobbleSampler(seed: number): Sampler {
  const cells: Cells = { nearest: 0, second: 0, id: 0 };
  return (u, v, sample) => {
    voronoi(u, v, 20, seed, 0.9, cells);
    const edge = cells.second - cells.nearest;
    const stone = smoothstep(0.02, 0.24, edge);
    const shade = hash2(cells.id, 3, seed);
    const hue = hash2(cells.id, 9, seed);
    const detail = fbm(u, v, 32, 3, seed + 5);
    const large = fbm(u, v, 4, 3, seed + 11);
    const puddle = smoothstep(0.6, 0.66, fbm(u, v, 3, 4, seed + 23));
    const gap = 1 - smoothstep(0.01, 0.08, edge);

    const tone = (0.72 + 0.45 * shade) * (0.85 + 0.3 * detail) * (0.8 + 0.4 * large);
    const wet = 1 - 0.5 * puddle;
    sample.height = lerp(Math.sqrt(stone) * (0.72 + 0.28 * shade) + (detail - 0.5) * 0.12 * stone, 0.6, puddle * 0.85);
    sample.r = lerp(lerp(0.4, 0.44, hue) * tone, 0.12, gap) * wet;
    sample.g = lerp(lerp(0.38, 0.39, hue) * tone, 0.1, gap) * wet;
    sample.b = lerp(lerp(0.37, 0.33, hue) * tone, 0.085, gap) * wet;
  };
}

/** Rough-cut stone blocks in courses, with mortar and soot streaks. */
export function stoneSampler(seed: number): Sampler {
  const COURSES = 7;
  const random = seededStream(seed);
  // Where each course's blocks end, from 0 to 1 across: 3 to 5 blocks a course, each course its own way.
  const joints = Array.from({ length: COURSES }, () => {
    const count = 3 + Math.floor(random() * 3);
    const offset = random();
    return Array.from({ length: count }, (_, block) => (offset + (block + (random() - 0.5) * 0.5) / count + 1) % 1).sort((a, b) => a - b);
  });
  return (u, v, sample) => {
    const rows = v * COURSES;
    const course = Math.floor(rows) % COURSES;
    const up = rows - Math.floor(rows);
    const ends = joints[course] as number[];
    const next = ends.findIndex((end) => u < end);
    const block = next === -1 ? ends.length - 1 : next - 1;
    const start = block >= 0 ? (ends[block] as number) : (ends.at(-1) as number) - 1;
    const end = next === -1 ? (ends[0] as number) + 1 : (ends[next] as number);
    const id = course * 16 + (block < 0 ? ends.length - 1 : block);

    const edge = Math.min(Math.min(u - start, end - u) * 2, Math.min(up, 1 - up) * (2 / COURSES));
    const mortar = 1 - smoothstep(0.006, 0.02, edge);
    const bevel = smoothstep(0, 0.05, edge);
    const chips = fbm(u, v, 16, 4, seed + 3);
    const pits = smoothstep(0.62, 0.7, fbm(u, v, 24, 3, seed + 9));
    const shade = hash2(id, 1, seed);
    const hue = hash2(id, 2, seed);

    const tone = (0.78 + 0.4 * shade) * (0.8 + 0.35 * chips) * (1 - 0.3 * pits);
    const streak = smoothstep(0.5, 0.85, stretchedFbm(u, v, 4, 1, 3, seed + 21));
    const soot = 1 - 0.3 * streak * (0.6 + 0.4 * fbm(u, v, 3, 2, seed + 30));
    sample.height = lerp(bevel * (0.8 + 0.2 * chips) + (shade - 0.5) * 0.08 - pits * 0.15, 0, mortar);
    sample.r = lerp(0.47 * tone * lerp(0.95, 1.06, hue) * soot, 0.24, mortar);
    sample.g = lerp(0.44 * tone * soot, 0.225, mortar);
    sample.b = lerp(0.4 * tone * lerp(1.05, 0.9, hue) * soot, 0.2, mortar);
  };
}

/** Dirty lime plaster with cracks, and a few fallen patches showing the brick behind. Made for a 4 m square. */
export function plasterSampler(seed: number): Sampler {
  const BRICKS_ACROSS = 16;
  const BRICK_COURSES = 56;
  const cells: Cells = { nearest: 0, second: 0, id: 0 };
  return (u, v, sample) => {
    const broad = fbm(u, v, 6, 6, seed);
    const fine = fbm(u, v, 96, 2, seed + 4);
    const stain = smoothstep(0.5, 0.85, fbm(u, v, 3, 5, seed + 8));
    const damp = smoothstep(0.55, 0.8, stretchedFbm(u, v, 6, 1, 4, seed + 12));
    const fallen = smoothstep(0.66, 0.7, fbm(u, v, 4, 5, seed + 15));
    voronoi(u, v, 14, seed + 2, 1, cells);
    const crackLine = 1 - smoothstep(0, 0.012, cells.second - cells.nearest);
    const crack = crackLine * smoothstep(0.5, 0.6, fbm(u, v, 10, 3, seed + 40)) * (1 - fallen);

    const rows = v * BRICK_COURSES;
    const course = Math.floor(rows);
    const across = u * BRICKS_ACROSS + (course % 2) * 0.5;
    const fx = across - Math.floor(across);
    const fy = rows - course;
    const onBrick = smoothstep(0.004, 0.01, Math.min(Math.min(fx, 1 - fx) * 0.125, Math.min(fy, 1 - fy) * 0.036));
    const brickTone = 0.8 + 0.4 * hash2(Math.floor(across) % BRICKS_ACROSS, course % BRICK_COURSES, seed);

    const plaster = (0.85 + 0.25 * broad) * (1 - 0.35 * stain) * (1 - 0.25 * damp) * (1 - 0.55 * crack);
    sample.height = lerp(0.75 + 0.1 * broad + 0.05 * fine - 0.3 * crack, 0.15 + 0.15 * onBrick, fallen);
    sample.r = lerp(0.62 * plaster, lerp(0.3, 0.4 * brickTone, onBrick), fallen);
    sample.g = lerp(0.56 * plaster, lerp(0.28, 0.25 * brickTone, onBrick), fallen);
    sample.b = lerp(0.45 * plaster, lerp(0.25, 0.19 * brickTone, onBrick), fallen);
  };
}

/** Weathered, partly charred planks, their grain running across (along u). */
export function woodSampler(seed: number): Sampler {
  const PLANKS = 8;
  return (u, v, sample) => {
    const rows = v * PLANKS;
    const plank = Math.floor(rows) % PLANKS;
    const fy = rows - Math.floor(rows);
    const tone = hash2(plank, 5, seed);
    const seam = 1 - smoothstep(0, 0.05, Math.min(fy, 1 - fy));
    const grain = stretchedFbm(u, v, 2, 48, 4, seed + 3 + plank);
    const rings = 0.5 + 0.5 * Math.sin((grain * 14 + v * 60) * Math.PI);
    const charred = smoothstep(0.38, 0.75, fbm(u, v, 5, 4, seed + 9)) * 0.9;

    const light = (0.75 + 0.35 * tone) * (0.8 + 0.3 * rings);
    const dark = 1 - 0.6 * seam;
    sample.height = 0.6 + 0.25 * rings * (1 - charred) + 0.1 * grain - 0.5 * seam;
    sample.r = lerp(0.36 * light, 0.06, charred) * dark;
    sample.g = lerp(0.25 * light, 0.052, charred) * dark;
    sample.b = lerp(0.17 * light, 0.045, charred) * dark;
  };
}

/** Curved clay tiles in courses, each course's lower edge lying over the course below, weathered and mossy. */
export function roofSampler(seed: number): Sampler {
  const COURSES = 8;
  const TILES_ACROSS = 10;
  return (u, v, sample) => {
    const rows = v * COURSES;
    const course = Math.floor(rows) % COURSES;
    // From a tile's lower edge (0) up to where the course above covers it (1).
    const up = rows - Math.floor(rows);
    const across = u * TILES_ACROSS + (course % 2) * 0.5;
    const side = across - Math.floor(across);
    const id = hash2(Math.floor(across) % TILES_ACROSS, course, seed);
    const gap = 1 - smoothstep(0.02, 0.07, Math.min(side, 1 - side));
    // The course above throws a shadow on the top of each tile; each tile's lower edge stands proud.
    const shadow = smoothstep(0.75, 1, up);
    const curve = Math.sin(side * Math.PI);
    const detail = fbm(u, v, 24, 3, seed + 3);
    const moss = smoothstep(0.55, 0.8, fbm(u, v, 4, 4, seed + 7)) * 0.7;

    const tone = (0.72 + 0.45 * id) * (0.85 + 0.3 * detail) * (1 - 0.55 * shadow) * (1 - 0.6 * gap);
    sample.height = (1 - 0.55 * up) * (0.7 + 0.3 * curve) * (1 - gap) + 0.05 * detail;
    sample.r = lerp(0.44 * tone, 0.13 * tone, moss);
    sample.g = lerp(0.21 * tone, 0.13 * tone, moss);
    sample.b = lerp(0.14 * tone, 0.08 * tone, moss);
  };
}

/** Trodden earth with grit, clods and small stones, damp in patches: the board's ground, tinted by each board's own colour. Made for a 3 m square. */
export function earthSampler(seed: number): Sampler {
  /** Small stones lie in about one cell in three, 18 cells to a side: about 35 stones a square metre. */
  const STONE_CELLS = 18;
  const STONE_SHARE = 0.35;
  const cells: Cells = { nearest: 0, second: 0, id: 0 };
  return (u, v, sample) => {
    // Stones' outlines wobble, so they aren't round.
    const wobble = (fbm(u, v, 64, 2, seed + 41) - 0.5) * 0.25;
    voronoi(u, v, STONE_CELLS, seed, 0.8, cells);
    const hasStone = hash2(cells.id, 7, seed) < STONE_SHARE;
    const radius = 0.15 + 0.25 * hash2(cells.id, 5, seed);
    const stone = hasStone ? 1 - smoothstep(radius * 0.55, radius, cells.nearest + wobble * radius * 2) : 0;
    const shade = hash2(cells.id, 3, seed);
    const hue = hash2(cells.id, 11, seed);
    const clods = fbm(u, v, 6, 4, seed + 9);
    const grit = fbm(u, v, 64, 2, seed + 3);
    const damp = smoothstep(0.55, 0.72, fbm(u, v, 3, 3, seed + 17));
    const ruts = smoothstep(0.62, 0.8, stretchedFbm(u, v, 2, 9, 3, seed + 29));

    const earth = (0.7 + 0.2 * (clods - 0.5) + 0.4 * (grit - 0.5)) * (1 - 0.1 * damp) * (1 - 0.08 * ruts);
    const rock = (0.42 + 0.3 * shade) * (0.9 + 0.2 * grit);
    sample.height = 0.3 * clods + 0.15 * grit - 0.2 * ruts + stone * (0.45 + 0.25 * shade);
    sample.r = lerp(earth, rock * lerp(0.95, 1.08, hue), stone);
    sample.g = lerp(earth * 0.92, rock, stone);
    sample.b = lerp(earth * 0.84, rock * lerp(1.04, 0.9, hue), stone);
  };
}

/** Short trodden grass, its blades lying every way, thinner in patches: pale, to be tinted by the ground's own colour. Made for a 3 m square. */
export function grassSampler(seed: number): Sampler {
  const blades = strands({ count: 5200, length: [0.022, 0.055], width: 0.0042, turn: (roll) => roll, seed });
  return (u, v, sample) => {
    const { height, shade } = blades(u, v);
    const tufts = fbm(u, v, 5, 3, seed + 3);
    const tone = (0.56 + 0.3 * height) * (0.84 + 0.26 * shade) * (0.8 + 0.4 * tufts);
    // The odd blade has dried.
    const dry = smoothstep(0.82, 0.95, shade) * height;
    sample.height = height * (0.6 + 0.4 * tufts);
    sample.r = tone * lerp(0.94, 1.14, dry);
    sample.g = tone;
    sample.b = tone * lerp(0.78, 0.7, dry);
  };
}

/** Old thatch: straw laid down the slope in courses, each course's ragged lower edge over the one below. Made for a 2 m square. */
export function thatchSampler(seed: number): Sampler {
  const COURSES = 3;
  /** How far straws stray from straight down the slope, as a share of a whole turn either way. */
  const STRAY = 0.05;
  const straws = strands({ count: 5200, length: [0.08, 0.2], width: 0.003, turn: (roll) => 0.25 + (roll - 0.5) * STRAY, seed });
  return (u, v, sample) => {
    const { height, shade } = straws(u, v);
    const ragged = (fbm(u, 0.5, 24, 3, seed + 5) - 0.5) * 0.25;
    // The square's own edge falls in the middle of a course.
    const rows = v * COURSES + 0.5 + ragged;
    // From a course's lower edge (0) up to where the course above covers it (1), in its shadow.
    const up = rows - Math.floor(rows);
    const shadow = smoothstep(0.8, 1, up);
    const weathered = fbm(u, v, 3, 4, seed + 9);
    const tone = (0.4 + 0.5 * height) * (0.75 + 0.45 * shade) * (1 - 0.5 * shadow) * (0.8 + 0.4 * weathered);
    sample.height = height * 0.5 + (1 - up) * 0.5;
    sample.r = tone * 0.92;
    sample.g = tone * 0.74;
    sample.b = tone * lerp(0.4, 0.5, weathered);
  };
}
