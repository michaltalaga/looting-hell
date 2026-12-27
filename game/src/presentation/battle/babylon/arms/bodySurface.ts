import { Vector3 } from "@babylonjs/core";
import type { TransformNode } from "@babylonjs/core";
import { shareOf } from "../../../../domain/shares";
import type { SkinPoint } from "./skin";

/** The outside of a body is known by its furthest point in each cell round it: bands this high, in metres, cut into this many sectors. */
const BAND = 0.065;
const SECTORS = 16;
/** How far apart, in sectors, two points of a band may be and still show together which way the skin between them faces. */
const NEIGHBOURS = 2;
/** How far round a place the surface is taken together, in metres: more is smoother, less follows folds and pouches closer. */
const SMOOTH = 0.075;
/** Points this much further than the nearest one, in metres, say nothing about the surface there. */
const FAR = 0.2;
/** How much of the view from a place the body fills when the place is hardly in it, and when it is, from 0 to 1: on its skin that is half. */
const HARDLY_IN = 0.25;
const IN = 0.5;
/** How far the nearest point may be from a place on the skin, in metres, as the points stand apart. */
const APART = 0.05;
/** Points nearer than this, in metres, fill no more of the view than from here. */
const NEAR = 0.04;
/** The bones that move a point the most, as many as are kept. */
const MOVERS = 4;
/** The numbers kept for each of them: where the point is and which way is out there, in the bone's own axes. */
const NUMBERS = 6;

/**
 * The outside of a body, clothes and all, as it bends. It is asked about for every frame of every move, so it is kept
 * as plain rows of numbers, and its sums make no small arrays on the way: those took half the time.
 */
export class BodySurface {
  private readonly bones: readonly TransformNode[];
  /** For each point its movers: which of the bones, how much of the point it moves, and its `NUMBERS`. */
  private readonly movers: Uint16Array;
  private readonly shares: Float32Array;
  private readonly held: Float32Array;
  /** Where each point is now, which way is out there, and how far it was from the place last asked about, squared. */
  private readonly spots: Float32Array;
  private readonly outs: Float32Array;
  private readonly offs: Float32Array;
  /** How much of the surface each point stands for, in square metres. */
  private readonly areas: Float32Array;

  /** `skin`: points all over the body as it is modelled. */
  constructor(skin: readonly SkinPoint[]) {
    const surface = outermost(skin);
    this.bones = [...new Set(surface.flatMap(({ point }) => point.shares.map(({ joint }) => joint.node)))];
    this.movers = new Uint16Array(surface.length * MOVERS);
    this.shares = new Float32Array(surface.length * MOVERS);
    this.held = new Float32Array(surface.length * MOVERS * NUMBERS);
    this.spots = new Float32Array(surface.length * 3);
    this.outs = new Float32Array(surface.length * 3);
    this.offs = new Float32Array(surface.length);
    this.areas = Float32Array.from(surface, ({ area }) => area);
    for (const [index, { point: { at, shares }, out }] of surface.entries()) {
      const kept = shares.toSorted((one, other) => other.share - one.share).slice(0, MOVERS);
      const all = kept.reduce((sum, { share }) => sum + share, 0);
      for (const [place, { joint, share }] of kept.entries()) {
        const mover = index * MOVERS + place;
        this.movers[mover] = this.bones.indexOf(joint.node);
        this.shares[mover] = share / all;
        Vector3.TransformCoordinates(at, joint.toBone).toArray(this.held, mover * NUMBERS);
        Vector3.TransformNormal(out, joint.toBone).toArray(this.held, mover * NUMBERS + 3);
      }
    }
  }

  /** Bends to where its bones are now. */
  bend(): void {
    const { movers, shares, held, spots, outs } = this;
    const worlds = this.bones.map((bone) => bone.getWorldMatrix().asArray());
    spots.fill(0);
    outs.fill(0);
    for (let mover = 0; mover < movers.length; mover += 1) {
      const share = shares[mover] as number;
      if (share === 0) continue;
      const world = worlds[movers[mover] as number] as ArrayLike<number>;
      const from = mover * NUMBERS;
      const to = Math.floor(mover / MOVERS) * 3;
      for (let axis = 0; axis < 3; axis += 1) {
        const x = world[axis]!;
        const y = world[axis + 4]!;
        const z = world[axis + 8]!;
        spots[to + axis]! += share * (held[from]! * x + held[from + 1]! * y + held[from + 2]! * z + world[axis + 12]!);
        outs[to + axis]! += share * (held[from + 3]! * x + held[from + 4]! * y + held[from + 5]! * z);
      }
    }
  }

  /**
   * How far, and which way, something round must move to lie on the body rather than in it, by its middle and how thick
   * it is from there; nowhere where it is clear already. A little further on it says a little else, so nothing jumps.
   */
  push(place: Vector3, thick: number): Vector3 {
    const { x, y, z } = place;
    const { spots, outs, offs } = this;
    let nearest = Infinity;
    for (let at = 0, point = 0; point < offs.length; point += 1, at += 3) {
      const offX = x - spots[at]!;
      const offY = y - spots[at + 1]!;
      const offZ = z - spots[at + 2]!;
      const off = offX * offX + offY * offY + offZ * offZ;
      offs[point] = off;
      if (off < nearest) nearest = off;
    }
    const away = Math.sqrt(nearest) - APART;
    if (away > FAR) return new Vector3();
    let all = 0;
    let above = 0;
    let wayX = 0;
    let wayY = 0;
    let wayZ = 0;
    for (let at = 0, point = 0; point < offs.length; point += 1, at += 3) {
      const further = offs[point]! - nearest;
      if (further > FAR * FAR) continue;
      const share = Math.exp(-further / (2 * SMOOTH * SMOOTH));
      const outX = outs[at]!;
      const outY = outs[at + 1]!;
      const outZ = outs[at + 2]!;
      all += share;
      above += share * ((x - spots[at]!) * outX + (y - spots[at + 1]!) * outY + (z - spots[at + 2]!) * outZ);
      wayX += share * outX;
      wayY += share * outY;
      wayZ += share * outZ;
    }
    // The way out is never longer than to the nearest skin, whatever its points taken together say.
    let off = Math.max(above / all, -Math.sqrt(nearest));
    // Past a hem or a shoulder the skin would go on there, but doesn't: a place the body isn't round is as far off as the nearest skin.
    if (off < thick && off < away) off += (1 - this.inside(place)) * (away - off);
    return off < thick ? new Vector3(wayX, wayY, wayZ).normalize().scaleInPlace(thick - off) : new Vector3();
  }

  /** How surely a place is in the body, from 0 to 1. */
  private inside({ x, y, z }: Vector3): number {
    const { spots, outs, areas } = this;
    let filled = 0;
    for (let at = 0, point = 0; point < areas.length; point += 1, at += 3) {
      const offX = spots[at]! - x;
      const offY = spots[at + 1]! - y;
      const offZ = spots[at + 2]! - z;
      const off = Math.sqrt(offX * offX + offY * offY + offZ * offZ + NEAR * NEAR);
      filled += (areas[point]! * (offX * outs[at]! + offY * outs[at + 1]! + offZ * outs[at + 2]!)) / (off * off * off);
    }
    return shareOf(filled / (4 * Math.PI), HARDLY_IN, IN);
  }
}

/** A point of the surface as the body is modelled, and which way is out there. */
interface Outer {
  readonly point: SkinPoint;
  readonly out: Vector3;
  /** How much of the surface it stands for, in square metres. */
  readonly area: number;
}

/** The furthest out of these points in every cell round the body, band by band. */
function outermost(skin: readonly SkinPoint[]): readonly Outer[] {
  const bands = Map.groupBy(skin, ({ at }) => Math.floor(at.y / BAND));
  return [...bands.values()].flatMap((band) => {
    const middle = middleOf(band);
    const ring: ({ readonly point: SkinPoint; readonly far: number } | undefined)[] = Array.from({ length: SECTORS }, () => undefined);
    for (const point of band) {
      const [x, z] = [point.at.x - middle.x, point.at.z - middle.z];
      const sector = Math.floor((Math.atan2(x, z) / (2 * Math.PI) + 0.5) * SECTORS) % SECTORS;
      const far = Math.hypot(x, z);
      if (far > (ring[sector]?.far ?? 0)) ring[sector] = { point, far };
    }
    return ring.flatMap((found, sector) => (found ? [{ point: found.point, out: outAt(ring.map((each) => each?.point.at), sector, middle), area: (BAND * 2 * Math.PI * found.far) / SECTORS }] : []));
  });
}

/** The middle of the box round a band of points. */
function middleOf(band: readonly SkinPoint[]): Vector3 {
  const [least, most] = [new Vector3(Infinity, 0, Infinity), new Vector3(-Infinity, 0, -Infinity)];
  for (const { at } of band) {
    least.minimizeInPlace(at);
    most.maximizeInPlace(at);
  }
  return least.addInPlace(most).scaleInPlace(0.5);
}

/** Which way is out of a ring of points at one of them: square to the way from the one before it to the one after. */
function outAt(ring: readonly (Vector3 | undefined)[], sector: number, middle: Vector3): Vector3 {
  const here = ring[sector] as Vector3;
  const next = (step: number) => Array.from({ length: NEIGHBOURS }, (_, away) => ring[(sector + step * (away + 1) + SECTORS) % SECTORS]).find((found) => found !== undefined) ?? here;
  const [before, after] = [next(-1), next(1)];
  const outward = new Vector3(here.x - middle.x, 0, here.z - middle.z).normalize();
  const square = new Vector3(after.z - before.z, 0, before.x - after.x).normalize();
  return square.scaleInPlace(Math.sign(Vector3.Dot(square, outward))).addInPlace(outward).normalize();
}
