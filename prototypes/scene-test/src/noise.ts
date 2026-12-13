// Small, dependency-free noise helpers. Everything that feeds a texture tiles
// seamlessly: lattice coordinates wrap at the given period.

export type Rng = () => number;

/** Deterministic pseudo-random generator (mulberry32). */
export function makeRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hash of an integer lattice point to [0, 1). */
export function hash2(x: number, y: number, seed: number): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function wrap(i: number, period: number): number {
  return ((i % period) + period) % period;
}

/** Smooth value noise, tiling with periods px / py on the lattice. */
export function valueNoise(x: number, y: number, px: number, py: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const x0 = wrap(xi, px);
  const y0 = wrap(yi, py);
  const x1 = wrap(xi + 1, px);
  const y1 = wrap(yi + 1, py);
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Fractal noise over texture space (u, v in [0, 1)), tiling. */
export function fbm(u: number, v: number, period: number, octaves: number, seed: number, gain = 0.5): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let p = period;
  for (let o = 0; o < octaves; o++) {
    sum += amp * valueNoise(u * p, v * p, p, p, seed + o * 101);
    norm += amp;
    amp *= gain;
    p *= 2;
  }
  return sum / norm;
}

/** Stretched fractal noise (different periods along u and v), tiling. */
export function fbmAniso(u: number, v: number, pu: number, pv: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * valueNoise(u * pu, v * pv, pu, pv, seed + o * 131);
    norm += amp;
    amp *= 0.5;
    pu *= 2;
    pv *= 2;
  }
  return sum / norm;
}

/** 1D smooth noise for non-tiling uses (wall profiles and similar). */
export function noise1(x: number, seed: number): number {
  return valueNoise(x, 0.5, 1 << 20, 1 << 20, seed);
}

export interface VoronoiResult {
  f1: number;
  f2: number;
  id: number;
}

/** Tiling Voronoi (cellular) noise. f2 - f1 approximates distance to a cell border. */
export function voronoi(u: number, v: number, cells: number, seed: number, jitter: number, out: VoronoiResult): VoronoiResult {
  const x = u * cells;
  const y = v * cells;
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  let f1 = 1e9;
  let f2 = 1e9;
  let id = 0;
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const gx = xi + i;
      const gy = yi + j;
      const wx = wrap(gx, cells);
      const wy = wrap(gy, cells);
      const px = gx + 0.5 + (hash2(wx, wy, seed) - 0.5) * jitter;
      const py = gy + 0.5 + (hash2(wx, wy, seed + 7) - 0.5) * jitter;
      const dx = px - x;
      const dy = py - y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < f1) {
        f2 = f1;
        f1 = d;
        id = wx + wy * cells;
      } else if (d < f2) {
        f2 = d;
      }
    }
  }
  out.f1 = f1;
  out.f2 = f2;
  out.id = id;
  return out;
}

export function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

export function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
