// The ruined street: houses with broken walls and timber framing, rubble,
// a barricade, a gibbet and distant ruins. All boxes are merged into one mesh
// per material, so the whole street costs only a handful of draw calls.

import {
  AbstractMesh,
  Material,
  Matrix,
  Mesh,
  MeshBuilder,
  Quaternion,
  Scene,
  Texture,
  Vector3,
  Vector4,
  VertexData,
} from "@babylonjs/core";
import { hash2, lerp, makeRng, noise1, type Rng } from "./noise";
import type { MaterialSet } from "./textures";

type Key = "stone" | "plaster" | "wood" | "metal" | "skyline" | "filler";

/** Metres of world space covered by one texture tile, per material. */
const UV_TILE: Record<Key, number> = { stone: 2, plaster: 2, wood: 2, metal: 1, skyline: 4, filler: 2 };

interface Rot {
  x?: number;
  y?: number;
  z?: number;
}

class GeoBatch {
  private parts = new Map<Key, VertexData[]>();
  boxCount = 0;

  private push(key: Key, vd: VertexData): void {
    let list = this.parts.get(key);
    if (!list) {
      list = [];
      this.parts.set(key, list);
    }
    list.push(vd);
  }

  /** Box centred at (cx, cy, cz). Unrotated boxes get world-aligned UVs so neighbours line up. */
  box(key: Key, cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, rot?: Rot): void {
    const S = UV_TILE[key];
    let faceUV: Vector4[];
    if (!rot) {
      const x0 = (cx - sx / 2) / S;
      const x1 = (cx + sx / 2) / S;
      const y0 = (cy - sy / 2) / S;
      const y1 = (cy + sy / 2) / S;
      const z0 = (cz - sz / 2) / S;
      const z1 = (cz + sz / 2) / S;
      const zf = new Vector4(x0, y0, x1, y1);
      const xf = new Vector4(z0, y0, z1, y1);
      const yf = new Vector4(x0, z0, x1, z1);
      faceUV = [zf, zf, xf, xf, yf, yf];
    } else {
      const zf = new Vector4(0, 0, sx / S, sy / S);
      const xf = new Vector4(0, 0, sz / S, sy / S);
      const yf = new Vector4(0, 0, sx / S, sz / S);
      faceUV = [zf, zf, xf, xf, yf, yf];
    }
    const vd = VertexData.CreateBox({ width: sx, height: sy, depth: sz, faceUV });
    const q = rot ? Quaternion.FromEulerAngles(rot.x ?? 0, rot.y ?? 0, rot.z ?? 0) : Quaternion.Identity();
    vd.transform(Matrix.Compose(Vector3.One(), q, new Vector3(cx, cy, cz)));
    this.push(key, vd);
    this.boxCount++;
  }

  cylinder(
    key: Key,
    cx: number,
    cy: number,
    cz: number,
    height: number,
    dTop: number,
    dBottom: number,
    tessellation: number,
    rot?: Rot,
  ): void {
    const vd = VertexData.CreateCylinder({ height, diameterTop: dTop, diameterBottom: dBottom, tessellation });
    const q = rot ? Quaternion.FromEulerAngles(rot.x ?? 0, rot.y ?? 0, rot.z ?? 0) : Quaternion.Identity();
    vd.transform(Matrix.Compose(Vector3.One(), q, new Vector3(cx, cy, cz)));
    this.push(key, vd);
  }

  build(scene: Scene, mats: Record<Key, Material>): Map<Key, Mesh> {
    const out = new Map<Key, Mesh>();
    for (const [key, list] of this.parts) {
      const merged = list[0];
      if (list.length > 1) merged.merge(list.slice(1), true);
      const mesh = new Mesh(`street-${key}`, scene);
      merged.applyToMesh(mesh);
      mesh.material = mats[key];
      mesh.isPickable = false;
      mesh.freezeWorldMatrix();
      out.set(key, mesh);
    }
    return out;
  }
}

// ---------------------------------------------------------------- rubble

interface RockInstance {
  m: Matrix;
  variant: number;
}

class Rubble {
  items: RockInstance[] = [];

  constructor(private rng: Rng) {}

  private add(x: number, y: number, z: number, s: number): void {
    const r = this.rng;
    const q = Quaternion.FromEulerAngles((r() - 0.5) * 0.8, r() * Math.PI * 2, (r() - 0.5) * 0.8);
    const scale = new Vector3(s * lerp(0.8, 1.3, r()), s * lerp(0.6, 1.0, r()), s * lerp(0.8, 1.3, r()));
    this.items.push({ m: Matrix.Compose(scale, q, new Vector3(x, y, z)), variant: Math.floor(r() * 3) });
  }

  /** A cone-shaped heap of stones. */
  pile(cx: number, cz: number, radius: number, height: number, count: number): void {
    const r = this.rng;
    for (let i = 0; i < count; i++) {
      const d = radius * Math.sqrt(r());
      const a = r() * Math.PI * 2;
      const falloff = 1 - d / radius;
      const s = lerp(0.14, 0.55, r()) * (0.5 + 0.6 * falloff);
      const y = r() * height * falloff + s * 0.2;
      this.add(cx + Math.cos(a) * d, y, cz + Math.sin(a) * d, s);
    }
  }

  /** Loose stones spread thinly over the ground. */
  scatter(cx: number, cz: number, rx: number, rz: number, count: number): void {
    const r = this.rng;
    for (let i = 0; i < count; i++) {
      const s = lerp(0.06, 0.22, r() * r());
      this.add(cx + (r() - 0.5) * 2 * rx, s * 0.25, cz + (r() - 0.5) * 2 * rz, s);
    }
  }

  build(scene: Scene, material: Material): Mesh[] {
    const meshes: Mesh[] = [];
    for (let v = 0; v < 3; v++) {
      const rock = MeshBuilder.CreateIcoSphere(`rock${v}`, { radius: 0.5, subdivisions: 1, flat: true }, scene);
      const positions = rock.getVerticesData("position")!;
      for (let i = 0; i < positions.length; i += 3) {
        // Same displacement for vertices that share a position, so faces stay closed.
        const kx = Math.round(positions[i] * 100);
        const ky = Math.round(positions[i + 1] * 100);
        const kz = Math.round(positions[i + 2] * 100);
        const f = 0.7 + 0.6 * hash2(kx + kz * 7, ky, 91 + v * 13);
        positions[i] *= f;
        positions[i + 1] *= f * 0.7;
        positions[i + 2] *= f;
      }
      const indices = rock.getIndices()!;
      const normals: number[] = [];
      VertexData.ComputeNormals(positions, indices, normals);
      rock.updateVerticesData("position", positions);
      rock.updateVerticesData("normal", normals);
      rock.material = material;
      rock.isPickable = false;

      const list = this.items.filter((it) => it.variant === v);
      const buffer = new Float32Array(list.length * 16);
      list.forEach((it, i) => it.m.copyToArray(buffer, i * 16));
      rock.thinInstanceSetBuffer("matrix", buffer, 16, true);
      rock.thinInstanceRefreshBoundingInfo(false);
      meshes.push(rock);
    }
    return meshes;
  }
}

// ---------------------------------------------------------------- walls

interface Opening {
  a0: number;
  a1: number;
  y0: number;
  y1: number;
  lintel?: boolean;
}

interface Segment {
  a0: number;
  a1: number;
  top: number;
}

type Axis = "x" | "z";
type Profile = (a: number) => number;

/** Height of one course of stone blocks (matches the stone texture: 7 rows per 2 m). */
const COURSE = 2 / 7;
const TIMBER_SPACING = 1.25;

/** Wall height along its length: noise plus a few deep breaches, scaled by damage. */
function makeProfile(rng: Rng, H: number, damage: number, a0: number, a1: number): Profile {
  const seed = Math.floor(rng() * 1e6);
  const breaches: { c: number; w: number; d: number }[] = [];
  const count = damage < 0.25 ? 0 : 1 + Math.floor(rng() * (damage > 0.6 ? 3 : 2));
  for (let i = 0; i < count; i++) {
    breaches.push({
      c: lerp(a0, a1, rng()),
      w: 0.8 + rng() * 2.5,
      d: H * (0.35 + 0.6 * rng()) * Math.min(1, damage * 1.4),
    });
  }
  const sag = damage * H * 0.35;
  return (a) => {
    let h = H - sag * noise1(a * 0.45, seed) - damage * 0.8 * noise1(a * 1.7, seed + 9);
    for (const b of breaches) {
      const d = (a - b.c) / b.w;
      if (Math.abs(d) < 1) h -= b.d * (1 - d * d);
    }
    return Math.max(0.3, h);
  };
}

function wallBox(b: GeoBatch, key: Key, axis: Axis, a0: number, a1: number, fixed: number, thick: number, y0: number, y1: number): void {
  const c = (a0 + a1) / 2;
  const cy = (y0 + y1) / 2;
  if (axis === "x") b.box(key, c, cy, fixed, a1 - a0, y1 - y0, thick);
  else b.box(key, fixed, cy, c, thick, y1 - y0, a1 - a0);
}

function topAt(tops: Segment[], a: number): number {
  for (const s of tops) if (a >= s.a0 && a <= s.a1) return s.top;
  return 0;
}

/**
 * A wall made of narrow vertical columns, each with its own broken top.
 * With timberFrom set, everything above that height is a plastered,
 * timber-framed upper storey.
 */
function buildWall(
  b: GeoBatch,
  axis: Axis,
  start: number,
  end: number,
  fixed: number,
  thick: number,
  profile: Profile,
  openings: Opening[],
  rng: Rng,
  timberFrom: number | null,
  jag: number,
  segWidth = 0.5,
  stoneKey: Key = "stone",
): Segment[] {
  // Plastered upper storeys break panel by panel between the timber posts,
  // each panel with its own sloping broken edge (or gone entirely).
  const panels: { top: number; slope: number; centre: number }[] = [];
  if (timberFrom !== null) {
    for (let p = start + 0.1; p < end; p += TIMBER_SPACING) {
      const centre = p + TIMBER_SPACING / 2;
      const fallen = rng() < 0.22;
      panels.push({
        top: fallen ? timberFrom : profile(centre) + (rng() - 0.5) * jag * 0.6,
        slope: (rng() - 0.5) * 0.9,
        centre,
      });
    }
  }

  const tops: Segment[] = [];
  let a = start;
  while (a < end - 0.01) {
    const w = Math.min(end - a, segWidth + rng() * segWidth * 0.6);
    const a0 = a;
    const a1 = a + w;
    const c = (a0 + a1) / 2;
    const raw = profile(c) + (rng() - 0.5) * jag;
    let top: number;
    if (timberFrom !== null && raw > timberFrom) {
      const panel = panels[Math.max(0, Math.min(panels.length - 1, Math.floor((c - start - 0.1) / TIMBER_SPACING)))];
      top = Math.max(timberFrom, Math.min(raw + 0.4, panel.top + panel.slope * (c - panel.centre)));
    } else {
      // Masonry breaks along its courses, so tops step in whole block heights.
      top = Math.max(COURSE, Math.round(raw / COURSE) * COURSE);
    }
    tops.push({ a0, a1, top });

    let pieces: [number, number][] = [[0, top]];
    for (const op of openings) {
      if (c <= op.a0 || c >= op.a1) continue;
      const next: [number, number][] = [];
      for (const [p0, p1] of pieces) {
        if (op.y1 <= p0 || op.y0 >= p1) {
          next.push([p0, p1]);
        } else {
          if (op.y0 > p0) next.push([p0, op.y0]);
          if (op.y1 < p1) next.push([op.y1, p1]);
        }
      }
      pieces = next;
    }

    for (const [p0, p1] of pieces) {
      if (p1 - p0 < 0.08) continue;
      if (timberFrom !== null && p1 > timberFrom) {
        if (p0 < timberFrom) wallBox(b, stoneKey, axis, a0, a1, fixed, thick, p0, timberFrom);
        wallBox(b, "plaster", axis, a0, a1, fixed, thick * 0.7, Math.max(p0, timberFrom), p1);
      } else {
        wallBox(b, stoneKey, axis, a0, a1, fixed, thick, p0, p1);
      }
    }

    // A loose block sitting crooked on a broken top.
    if (jag > 0.25 && top > 0.6 && rng() < 0.3 && (timberFrom === null || top < timberFrom)) {
      const bw = w * lerp(0.5, 0.8, rng());
      if (axis === "x") b.box(stoneKey, c, top + 0.11, fixed, bw, 0.22, thick * 0.85, { y: (rng() - 0.5) * 0.4 });
      else b.box(stoneKey, fixed, top + 0.11, c, thick * 0.85, 0.22, bw, { y: (rng() - 0.5) * 0.4 });
    }
    a = a1;
  }

  for (const op of openings) {
    if (!op.lintel) continue;
    const c = (op.a0 + op.a1) / 2;
    if (topAt(tops, c) < op.y1 + 0.25) continue;
    wallBox(b, "wood", axis, op.a0 - 0.15, op.a1 + 0.15, fixed, thick + 0.04, op.y1, op.y1 + 0.2);
  }

  if (timberFrom !== null) addTimber(b, axis, start, end, fixed, thick, tops, timberFrom, rng);
  return tops;
}

function addTimber(
  b: GeoBatch,
  axis: Axis,
  start: number,
  end: number,
  fixed: number,
  thick: number,
  tops: Segment[],
  tf: number,
  rng: Rng,
): void {
  const T = thick * 0.7 + 0.08;
  // Sill beam along every stretch that still stands above the stone storey.
  let runStart: number | null = null;
  for (let i = 0; i < tops.length; i++) {
    const s = tops[i];
    const ok = s.top > tf + 0.15;
    if (ok && runStart === null) runStart = s.a0;
    const last = i === tops.length - 1;
    if (runStart !== null && (!ok || last)) {
      const runEnd = ok ? s.a1 : s.a0;
      if (runEnd - runStart > 0.3) wallBox(b, "wood", axis, runStart, runEnd, fixed, T + 0.02, tf, tf + 0.2);
      runStart = null;
    }
  }
  // Beam ends poking through the wall where the floor joists sat.
  for (let a = start + 0.45; a < end - 0.2; a += 0.9) {
    if (topAt(tops, a) < tf + 0.1) continue;
    if (axis === "x") b.box("wood", a, tf - 0.12, fixed, 0.16, 0.16, thick + 0.5);
    else b.box("wood", fixed, tf - 0.12, a, thick + 0.5, 0.16, 0.16);
  }
  // Posts and diagonal braces.
  const spacing = TIMBER_SPACING;
  for (let a = start + 0.1; a < end - 0.05; a += spacing) {
    const h = Math.min(topAt(tops, a - 0.08), topAt(tops, a + 0.08)) - tf;
    if (h < 0.5) continue;
    const ph = h - (rng() < 0.3 ? rng() * 0.5 : 0);
    if (axis === "x") b.box("wood", a, tf + ph / 2, fixed, 0.17, ph, T);
    else b.box("wood", fixed, tf + ph / 2, a, T, ph, 0.17);

    const a2 = a + spacing;
    if (a2 < end && rng() < 0.5) {
      const h2 = topAt(tops, a2) - tf;
      const bh = Math.min(h, h2, 1.7) - 0.15;
      if (bh > 0.8) {
        const dx = spacing - 0.17;
        const len = Math.hypot(dx, bh);
        const ang = Math.atan2(bh, dx) * (rng() < 0.5 ? 1 : -1);
        const cy = tf + 0.2 + bh / 2;
        if (axis === "x") b.box("wood", a + spacing / 2, cy, fixed, len, 0.14, T, { z: ang });
        else b.box("wood", fixed, cy, a + spacing / 2, T, 0.14, len, { x: ang });
      }
    }
  }
}

// ---------------------------------------------------------------- houses

interface HouseSpec {
  x0: number;
  x1: number;
  /** z of the street-facing wall face. */
  zf: number;
  depth: number;
  /** +1: house extends toward +z (north side), -1: toward -z. */
  side: 1 | -1;
  H: number;
  damage: number;
  upper: boolean;
  doorAt?: number;
  seed: number;
}

function buildHouse(b: GeoBatch, rubble: Rubble, spec: HouseSpec): void {
  const rng = makeRng(spec.seed);
  const t = 0.45;
  const tf = spec.upper && spec.H > 4 ? 3.3 : null;
  const zb = spec.zf + spec.side * spec.depth;
  const zFront = spec.zf + (spec.side * t) / 2;
  const zBack = zb - (spec.side * t) / 2;
  const zmin = Math.min(spec.zf, zb);
  const zmax = Math.max(spec.zf, zb);
  const jag = 0.15 + spec.damage * 0.55;

  // Front wall: a door, ground-floor windows and upper windows.
  const doorX = spec.doorAt ?? lerp(spec.x0 + 1.3, spec.x1 - 1.3, rng());
  const ops: Opening[] = [{ a0: doorX - 0.65, a1: doorX + 0.65, y0: -1, y1: 2.4, lintel: true }];
  for (let wx = spec.x0 + 1.2; wx < spec.x1 - 0.9; wx += 2.1) {
    if (Math.abs(wx - doorX) < 1.5) continue;
    ops.push({ a0: wx - 0.45, a1: wx + 0.45, y0: 1.0, y1: 2.2, lintel: true });
  }
  if (tf !== null) {
    for (let wx = spec.x0 + 1.0; wx < spec.x1 - 0.8; wx += 1.9) {
      ops.push({ a0: wx - 0.4, a1: wx + 0.4, y0: tf + 0.8, y1: tf + 2.1 });
    }
  }
  const front = makeProfile(rng, spec.H, spec.damage, spec.x0, spec.x1);
  buildWall(b, "x", spec.x0, spec.x1, zFront, t, front, ops, rng, tf, jag);

  const backX = lerp(spec.x0 + 1, spec.x1 - 1, rng());
  const back = makeProfile(rng, spec.H * 0.95, Math.min(1, spec.damage + 0.1), spec.x0, spec.x1);
  buildWall(b, "x", spec.x0, spec.x1, zBack, t, back, [{ a0: backX - 0.45, a1: backX + 0.45, y0: 1.1, y1: 2.2 }], rng, tf, jag);

  const sideStart = zmin + t;
  const sideEnd = zmax - t;
  const midZ = (sideStart + sideEnd) / 2;
  buildWall(b, "z", sideStart, sideEnd, spec.x0 + t / 2, t, makeProfile(rng, spec.H, spec.damage, sideStart, sideEnd), [], rng, tf, jag);
  buildWall(
    b,
    "z",
    sideStart,
    sideEnd,
    spec.x1 - t / 2,
    t,
    makeProfile(rng, spec.H, spec.damage, sideStart, sideEnd),
    [{ a0: midZ - 0.45, a1: midZ + 0.45, y0: 1.1, y1: 2.2 }],
    rng,
    tf,
    jag,
  );

  // Rubble spilling into the street wherever the front wall has fallen.
  for (let x = spec.x0 + 0.8; x < spec.x1 - 0.5; x += 1.6) {
    const h = front(x);
    if (h < spec.H * 0.5 && rng() < 0.8) {
      const size = (spec.H - h) / spec.H;
      rubble.pile(x, spec.zf - spec.side * 0.8, 0.9 + size * 1.1, 0.4 + size * 0.7, Math.floor(25 + size * 50));
    }
  }
  // Inside: heaps of fallen masonry.
  const piles = 1 + Math.floor(spec.damage * 3);
  for (let i = 0; i < piles; i++) {
    const px = lerp(spec.x0 + 1, spec.x1 - 1, rng());
    const pz = lerp(zmin + 1.2, zmax - 1.2, rng());
    rubble.pile(px, pz, 1 + rng() * 1.4, 0.5 + spec.damage * 1.2, Math.floor(40 + spec.damage * 80));
  }
  rubble.scatter((spec.x0 + spec.x1) / 2, (zmin + zmax) / 2, (spec.x1 - spec.x0) / 2, spec.depth / 2, 40);

  // Upper floor: planks from the back wall, broken off at a ragged edge.
  if (tf !== null) {
    const inner = spec.depth - 2 * t;
    const backInner = zb - spec.side * t;
    for (let z = 0.6; z < inner; z += 1.0) {
      const jz = backInner - spec.side * z;
      const ok = rng() > spec.damage * 0.6;
      if (!ok) continue;
      const len = (spec.x1 - spec.x0 - 2 * t) * lerp(0.4, 1, rng());
      const sx = rng() < 0.5 ? spec.x0 + t + len / 2 : spec.x1 - t - len / 2;
      b.box("wood", sx, tf - 0.22, jz, len, 0.2, 0.18);
    }
    for (let x = spec.x0 + t + 0.12; x < spec.x1 - t - 0.1; x += 0.25) {
      if (rng() < 0.12 + spec.damage * 0.2) continue;
      const len = inner * Math.max(0, Math.min(1, 0.2 + noise1(x * 0.9, spec.seed) * 0.9 - spec.damage * 0.35));
      if (len < 0.4) continue;
      b.box("wood", x, tf - 0.08, backInner - (spec.side * len) / 2, 0.23, 0.06, len);
    }
    // One joist hanging down where the floor gave way.
    const hx = lerp(spec.x0 + 1, spec.x1 - 1, rng());
    b.box("wood", hx, tf - 1.1, (spec.zf + zb) / 2, 0.18, 0.18, 2.6, { x: spec.side * 0.75 });
  }

  // Charred rafters on the taller, less damaged houses.
  if (spec.H > 5 && spec.damage < 0.6) {
    const n = 3 + Math.floor(rng() * 3);
    for (let i = 0; i < n; i++) {
      const x = lerp(spec.x0 + 0.6, spec.x1 - 0.6, (i + 0.5) / n) + (rng() - 0.5) * 0.4;
      const len = lerp(2.5, 4.2, rng());
      const pitch = 0.55 + rng() * 0.15;
      const zc = zb - spec.side * (Math.cos(pitch) * len * 0.5 + 0.2);
      b.box("wood", x, spec.H * 0.92 + Math.sin(pitch) * len * 0.5, zc, 0.15, 0.17, len, { x: spec.side * pitch });
    }
  }

  // Fallen beams inside.
  for (let i = 0; i < 2; i++) {
    const x = lerp(spec.x0 + 1, spec.x1 - 1, rng());
    const z = lerp(zmin + 1, zmax - 1, rng());
    b.box("wood", x, 0.35, z, 0.2, 0.2, lerp(2, 3.5, rng()), { y: rng() * Math.PI, x: (rng() - 0.5) * 0.3, z: 0.25 });
  }
}

// ---------------------------------------------------------------- props

function brazier(b: GeoBatch, x: number, z: number): void {
  b.cylinder("metal", x, 1.0, z, 0.32, 0.85, 0.45, 14);
  b.cylinder("metal", x, 0.45, z, 0.85, 0.1, 0.14, 8);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    b.box("metal", x + Math.cos(a) * 0.22, 0.06, z + Math.sin(a) * 0.22, 0.5, 0.06, 0.08, { y: -a });
  }
}

function crate(b: GeoBatch, x: number, y: number, z: number, s: number, ry: number): void {
  b.box("wood", x, y + s / 2, z, s, s, s, { y: ry });
}

function barrel(b: GeoBatch, x: number, z: number, lying = false, ry = 0): void {
  if (lying) b.cylinder("wood", x, 0.3, z, 0.85, 0.6, 0.6, 14, { z: Math.PI / 2, y: ry });
  else b.cylinder("wood", x, 0.43, z, 0.85, 0.6, 0.6, 14);
}

function gibbet(b: GeoBatch, rubble: Rubble, x: number, z: number): void {
  b.box("wood", x, 2.6, z, 0.28, 5.2, 0.28);
  b.box("wood", x + 0.8, 5.0, z, 1.9, 0.22, 0.22);
  b.box("wood", x + 0.45, 4.55, z, 0.14, 1.1, 0.14, { z: Math.PI / 4 });
  b.box("metal", x + 1.55, 4.45, z, 0.04, 0.9, 0.04);
  const cy = 3.35;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    b.box("metal", x + 1.55 + Math.cos(a) * 0.36, cy, z + Math.sin(a) * 0.36, 0.035, 1.3, 0.035);
  }
  b.cylinder("metal", x + 1.55, cy + 0.66, z, 0.06, 0.8, 0.8, 16);
  b.cylinder("metal", x + 1.55, cy + 0.86, z, 0.36, 0.05, 0.8, 16);
  b.cylinder("metal", x + 1.55, cy - 0.66, z, 0.05, 0.78, 0.78, 16);
  rubble.pile(x, z, 0.7, 0.35, 25);
}

function brokenColumn(b: GeoBatch, x: number, z: number): void {
  b.box("stone", x, 0.35, z, 1.5, 0.7, 1.5);
  b.box("stone", x, 0.78, z, 1.2, 0.16, 1.2);
  b.cylinder("stone", x, 0.86 + 1.1, z, 2.2, 0.5, 0.56, 12);
  b.cylinder("stone", x + 1.3, 0.27, z + 0.5, 0.9, 0.52, 0.52, 12, { z: Math.PI / 2, y: 0.4 });
}

function barricade(b: GeoBatch, rubble: Rubble): void {
  // An overturned cart, crates and barrels: cover in the middle of the street.
  b.box("wood", 5.0, 0.62, 2.3, 0.16, 1.2, 2.7, { y: 0.18 });
  b.box("wood", 5.35, 0.55, 2.25, 0.9, 0.1, 2.6, { y: 0.18, z: -0.25 });
  b.cylinder("wood", 5.45, 0.75, 1.3, 0.12, 1.1, 1.1, 18, { z: Math.PI / 2, y: 0.18 });
  b.cylinder("wood", 5.2, 0.55, 3.35, 0.12, 1.1, 1.1, 18, { x: 0.5 });
  b.box("wood", 5.9, 0.08, 2.2, 0.12, 0.12, 2.8, { y: -0.6 });
  crate(b, 4.3, 0, 0.9, 0.7, 0.3);
  crate(b, 4.35, 0.7, 0.95, 0.6, 0.9);
  crate(b, 5.85, 0, 3.9, 0.7, -0.2);
  barrel(b, 6.1, 0.6);
  barrel(b, 3.9, 3.4, true, 0.8);
  rubble.scatter(5, 2.2, 1.8, 2, 30);
}

// ---------------------------------------------------------------- filler & skyline

/** A cheap ruined block: four jagged walls, no openings. */
function simpleRuin(b: GeoBatch, rng: Rng, key: Key, x: number, z: number, w: number, d: number, H: number, damage: number): void {
  const t = 0.6;
  const seg = key === "skyline" ? 1.4 : 0.8;
  const jag = 0.3 + damage;
  const p = () => makeProfile(rng, H, damage, -100, 100);
  const wall = (axis: Axis, s: number, e: number, f: number) => {
    const prof = p();
    let a = s;
    while (a < e - 0.01) {
      const sw = Math.min(e - a, seg + rng() * seg * 0.5);
      const top = Math.max(0.3, prof(a + sw / 2) + (rng() - 0.5) * jag);
      wallBox(b, key, axis, a, a + sw, f, t, 0, top);
      a += sw;
    }
  };
  wall("x", x - w / 2, x + w / 2, z - d / 2 + t / 2);
  wall("x", x - w / 2, x + w / 2, z + d / 2 - t / 2);
  wall("z", z - d / 2 + t, z + d / 2 - t, x - w / 2 + t / 2);
  wall("z", z - d / 2 + t, z + d / 2 - t, x + w / 2 - t / 2);
}

function skyline(b: GeoBatch, rubble: Rubble, rng: Rng): { glowSpots: Vector3[] } {
  // Second row of ruins behind the street houses, textured.
  for (const side of [1, -1]) {
    for (let x = -44; x < 44; x += 8 + rng() * 3) {
      const w = 5 + rng() * 3;
      const d = 5 + rng() * 2;
      const z = side * (18 + rng() * 4);
      simpleRuin(b, rng, "filler", x + w / 2, z, w, d, 3 + rng() * 6, 0.5 + rng() * 0.4);
      if (rng() < 0.5) rubble.pile(x + w / 2, z - side * (d / 2 + 0.8), 1.5, 0.8, 50);
    }
  }
  // The street continues into the fog on both ends.
  for (const end of [-1, 1]) {
    for (const side of [1, -1]) {
      for (let x = 24; x < 46; x += 7 + rng() * 2) {
        simpleRuin(b, rng, "filler", end * (x + 3), side * (7.5 + rng() * 1.5), 5.5, 5, 3 + rng() * 5, 0.5 + rng() * 0.4);
      }
    }
  }
  // Far silhouettes, untextured.
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2 + rng() * 0.08;
    const r = 55 + rng() * 25;
    const x = Math.cos(a) * r * 1.2;
    const z = Math.sin(a) * r;
    simpleRuin(b, rng, "skyline", x, z, 7 + rng() * 8, 6 + rng() * 6, 6 + rng() * 14, 0.6);
  }

  // A ruined cathedral to the north-west, fires burning inside.
  const cx = -22;
  const cz = 50;
  const naveOps: Opening[] = [];
  for (let z = cz - 11; z < cz + 12; z += 4) naveOps.push({ a0: z - 0.8, a1: z + 0.8, y0: 4, y1: 12.5 });
  const nave = makeProfile(rng, 18, 0.55, cz - 14, cz + 14);
  buildWall(b, "z", cz - 14, cz + 14, cx - 6, 1.2, nave, naveOps, rng, null, 0.8, 1.2, "skyline");
  buildWall(b, "z", cz - 14, cz + 14, cx + 6, 1.2, makeProfile(rng, 18, 0.7, cz - 14, cz + 14), naveOps, rng, null, 0.8, 1.2, "skyline");
  const tower = makeProfile(rng, 30, 0.15, -10, 10);
  const towerOps: Opening[] = [{ a0: -1.2, a1: 1.2, y0: 22, y1: 26 }];
  const tz = cz - 18;
  const shift = (ops: Opening[], by: number) => ops.map((o) => ({ ...o, a0: by + o.a0, a1: by + o.a1 }));
  buildWall(b, "x", cx - 3.5, cx + 3.5, tz - 3.5, 1.2, (a) => tower(a - cx), shift(towerOps, cx), rng, null, 0.3, 1.2, "skyline");
  buildWall(b, "x", cx - 3.5, cx + 3.5, tz + 3.5, 1.2, (a) => tower(a - cx), [], rng, null, 0.3, 1.2, "skyline");
  buildWall(b, "z", tz - 2.9, tz + 2.9, cx - 3.5, 1.2, (a) => tower(a - tz) - 1, [], rng, null, 0.3, 1.2, "skyline");
  buildWall(b, "z", tz - 2.9, tz + 2.9, cx + 3.5, 1.2, (a) => tower(a - tz) - 1, shift(towerOps, tz), rng, null, 0.3, 1.2, "skyline");
  b.cylinder("skyline", cx, 30 + 5, tz, 10, 1.8, 7.5, 4, { y: Math.PI / 4 });

  // A broken round keep to the south-east.
  b.cylinder("skyline", 40, 10, -48, 20, 9, 10, 18);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    b.box("skyline", 40 + Math.cos(a) * 4.3, 20 + 1 + rng() * 2.5, -48 + Math.sin(a) * 4.3, 2.2, 2 + rng() * 5, 1.2, { y: -a });
  }

  return {
    glowSpots: [new Vector3(cx, 7, cz - 4), new Vector3(cx, 7, cz + 6), new Vector3(cx, 24, tz)],
  };
}

// ---------------------------------------------------------------- street

export interface StreetResult {
  ground: Mesh;
  /** Meshes that should cast shadows. */
  casters: AbstractMesh[];
  /** Meshes that should receive shadows. */
  receivers: AbstractMesh[];
  brazierSpots: Vector3[];
  interiorFire: Vector3;
  glowSpots: Vector3[];
}

export function buildStreet(scene: Scene, mats: MaterialSet): StreetResult {
  const t0 = performance.now();
  const b = new GeoBatch();
  const rng = makeRng(1337);
  const rubble = new Rubble(makeRng(4242));

  const houses: HouseSpec[] = [
    // North side (front at z = 4.5).
    { x0: -22, x1: -15.5, zf: 4.5, depth: 6, side: 1, H: 6.5, damage: 0.5, upper: true, seed: 1 },
    { x0: -15, x1: -9, zf: 4.5, depth: 5.5, side: 1, H: 4.2, damage: 0.85, upper: false, seed: 2 },
    { x0: -8.5, x1: -4.5, zf: 4.5, depth: 5, side: 1, H: 7.0, damage: 0.35, upper: true, seed: 3 },
    { x0: -4, x1: 4, zf: 9, depth: 6, side: 1, H: 8.5, damage: 0.55, upper: true, seed: 4 },
    { x0: 4.5, x1: 9.5, zf: 4.5, depth: 6, side: 1, H: 5.5, damage: 0.6, upper: true, seed: 5 },
    { x0: 10, x1: 16, zf: 4.5, depth: 6, side: 1, H: 6.0, damage: 0.45, upper: true, doorAt: 12.6, seed: 6 },
    { x0: 16.5, x1: 22, zf: 4.5, depth: 5.5, side: 1, H: 3.0, damage: 0.9, upper: false, seed: 7 },
    // South side (front at z = -4.5).
    { x0: -22, x1: -16.5, zf: -4.5, depth: 6, side: -1, H: 5.0, damage: 0.7, upper: true, seed: 8 },
    { x0: -16, x1: -10.5, zf: -4.5, depth: 6, side: -1, H: 7.0, damage: 0.4, upper: true, seed: 9 },
    { x0: -10, x1: -4.5, zf: -4.5, depth: 5.5, side: -1, H: 3.5, damage: 0.85, upper: false, seed: 10 },
    { x0: -4, x1: 4, zf: -9, depth: 6, side: -1, H: 6.5, damage: 0.6, upper: true, seed: 11 },
    { x0: 4.5, x1: 11, zf: -4.5, depth: 6, side: -1, H: 6.0, damage: 0.5, upper: true, seed: 12 },
    { x0: 11.5, x1: 16, zf: -4.5, depth: 5.5, side: -1, H: 4.0, damage: 0.75, upper: false, seed: 13 },
    { x0: 16.5, x1: 22, zf: -4.5, depth: 6, side: -1, H: 7.0, damage: 0.35, upper: true, seed: 14 },
  ];
  for (const h of houses) buildHouse(b, rubble, h);

  // Plaza furniture and street clutter.
  gibbet(b, rubble, 1.2, 6.8);
  brokenColumn(b, -2.2, -6.6);
  barricade(b, rubble);
  const brazierSpots = [
    new Vector3(-16, 0, 3.4),
    new Vector3(-8, 0, -3.4),
    new Vector3(-3.2, 0, 7.4),
    new Vector3(3.6, 0, -7.2),
    new Vector3(9, 0, 3.4),
    new Vector3(17.5, 0, -3.4),
  ];
  for (const p of brazierSpots) brazier(b, p.x, p.z);
  for (let i = 0; i < 14; i++) {
    const x = lerp(-20, 20, rng());
    const z = (rng() < 0.5 ? 1 : -1) * lerp(3.6, 4.0, rng());
    if (Math.abs(x) < 4.5) continue;
    if (rng() < 0.5) crate(b, x, 0, z, lerp(0.5, 0.75, rng()), rng() * Math.PI);
    else barrel(b, x, z, rng() < 0.3, rng() * Math.PI);
  }
  rubble.scatter(0, 0, 22, 4, 220);
  rubble.scatter(0, 0, 4, 8, 60);

  const sky = skyline(b, rubble, rng);

  const built = b.build(scene, {
    stone: mats.stone,
    plaster: mats.plaster,
    wood: mats.wood,
    metal: mats.metal,
    skyline: mats.skyline,
    filler: mats.stone,
  });
  const rocks = rubble.build(scene, mats.stone);

  const ground = MeshBuilder.CreateGround("ground", { width: 200, height: 200, subdivisions: 1 }, scene);
  ground.material = mats.cobble;
  for (const tex of [mats.cobble.albedoTexture, mats.cobble.bumpTexture, mats.cobble.metallicTexture]) {
    if (tex instanceof Texture) {
      tex.uScale = 200 / 3;
      tex.vScale = 200 / 3;
    }
  }
  ground.metadata = { pick: "ground" };
  ground.freezeWorldMatrix();

  // Distant filler and skyline stay out of the shadow maps: they'd only blur the shadows up close.
  const near = (k: Key) => k !== "skyline" && k !== "filler";
  const streetMeshes = [...built.entries()].filter(([k]) => near(k)).map(([, m]) => m);
  const farMeshes = [...built.entries()].filter(([k]) => !near(k)).map(([, m]) => m);
  console.info(
    `[street] ${b.boxCount} boxes, ${rubble.items.length} rubble stones, built in ${Math.round(performance.now() - t0)} ms`,
  );

  return {
    ground,
    casters: [...streetMeshes, ...rocks],
    receivers: [ground, ...streetMeshes, ...rocks, ...farMeshes],
    brazierSpots,
    interiorFire: new Vector3(12.6, 0, 7.6),
    glowSpots: sky.glowSpots,
  };
}
