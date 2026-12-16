// Small noise functions for textures that tile: every lattice wraps at the period it is given.

/** A repeatable stream of numbers from 0 to 1 (mulberry32). */
export function seededStream(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** A repeatable number from 0 to 1 for a lattice point. */
export function hash2(x: number, y: number, seed: number): number {
  let mixed = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
  mixed = Math.imul(mixed ^ (mixed >>> 13), 1274126177);
  mixed ^= mixed >>> 16;
  return (mixed >>> 0) / 4_294_967_296;
}

function wrap(index: number, period: number): number {
  return ((index % period) + period) % period;
}

/** Smooth noise from 0 to 1 that repeats every periodX across and periodY down. */
export function valueNoise(x: number, y: number, periodX: number, periodY: number, seed: number): number {
  const left = Math.floor(x);
  const top = Math.floor(y);
  const fx = x - left;
  const fy = y - top;
  const [x0, x1, y0, y1] = [wrap(left, periodX), wrap(left + 1, periodX), wrap(top, periodY), wrap(top + 1, periodY)];
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/** Noise in layers, each finer and fainter than the last, over a texture's square (u and v from 0 to 1); it tiles. */
export function fbm(u: number, v: number, period: number, octaves: number, seed: number, gain = 0.5): number {
  return stretchedFbm(u, v, period, period, octaves, seed, gain);
}

/** As fbm, but with features stretched: a different period across (u) and down (v). */
export function stretchedFbm(u: number, v: number, periodU: number, periodV: number, octaves: number, seed: number, gain = 0.5): number {
  let sum = 0;
  let amplitude = 0.5;
  let total = 0;
  for (let octave = 0; octave < octaves; octave += 1) {
    const scale = 2 ** octave;
    sum += amplitude * valueNoise(u * periodU * scale, v * periodV * scale, periodU * scale, periodV * scale, seed + octave * 101);
    total += amplitude;
    amplitude *= gain;
  }
  return sum / total;
}

/** The nearest and second-nearest cell centres of a tiling Voronoi pattern, and the nearest cell's id. */
export interface Cells {
  nearest: number;
  second: number;
  id: number;
}

/** Cellular noise that tiles: f2 − f1 (second − nearest) is about the distance to a cell's border. */
export function voronoi(u: number, v: number, cells: number, seed: number, jitter: number, out: Cells): Cells {
  const x = u * cells;
  const y = v * cells;
  const column = Math.floor(x);
  const row = Math.floor(y);
  out.nearest = Infinity;
  out.second = Infinity;
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      const wx = wrap(column + dx, cells);
      const wy = wrap(row + dy, cells);
      const centreX = column + dx + 0.5 + (hash2(wx, wy, seed) - 0.5) * jitter;
      const centreY = row + dy + 0.5 + (hash2(wx, wy, seed + 7) - 0.5) * jitter;
      const distance = Math.hypot(centreX - x, centreY - y);
      if (distance < out.nearest) {
        out.second = out.nearest;
        out.nearest = distance;
        out.id = wx + wy * cells;
      } else if (distance < out.second) out.second = distance;
    }
  }
  return out;
}

export function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

export function smoothstep(from: number, to: number, x: number): number {
  const t = clamp01((x - from) / (to - from));
  return t * t * (3 - 2 * t);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
