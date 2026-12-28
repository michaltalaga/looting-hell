import type { Scene } from "@babylonjs/core";
import { Color3, Material, Mesh, PBRMaterial, VertexData } from "@babylonjs/core";
import { Matrix, spotIn, wayIn } from "../../../space/matrix";
import { Vector3 } from "../../../space/vector3";
import { sharedMesh } from "../bakedBody";
import type { HeldModel } from "../heldModel";

/** How wide and thick a strap is, in metres. */
const WIDE = 0.055;
const THICK = 0.014;
/** Dark brown leather, as light. */
const LEATHER = new Color3(0.045, 0.02, 0.009);

/** A flat face of what is strapped on, by its three corners. */
export type Triangle = readonly [Vector3, Vector3, Vector3];

/** A spot in a strap's own plane: how far along it is across the chest, and how far before it. */
interface Flat {
  readonly along: number;
  readonly before: number;
}

/** The way of one strap: a spot on the front that it goes through, and which way it rises there, by the angle it is tilted at, in radians: at 0 it goes straight across the chest. */
export interface StrapWay {
  readonly through: Vector3;
  readonly tilt: number;
}

/** Where straps are made, `from` the axes they are measured in to those they are drawn in. */
interface Made {
  readonly from: Matrix;
  readonly scene: Scene;
}

/** Straps pulled tight round a body and the thing on its back, each its own way: `flesh` is what they lie on, all in the axes in which the body looks along Z. */
export function strapsRound(flesh: readonly Vector3[], thing: readonly Triangle[], ways: readonly StrapWay[], { from, scene }: Made): HeldModel {
  const data = new VertexData();
  const [positions, normals, indices]: [number[], number[], number[]] = [[], [], []];
  const face = (corners: readonly Vector3[], out: Vector3) => {
    const [first, second, third] = corners as [Vector3, Vector3, Vector3];
    const facesOut = Vector3.Dot(Vector3.Cross(second.subtract(first), third.subtract(first)), out) > 0;
    const start = positions.length / 3;
    for (const corner of corners) {
      positions.push(...corner.asArray());
      normals.push(...out.asArray());
    }
    indices.push(...(facesOut ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map((corner) => start + corner));
  };
  for (const { through, tilt } of ways) {
    const along = new Vector3(Math.cos(tilt), Math.sin(tilt), 0);
    const aside = new Vector3(-Math.sin(tilt), Math.cos(tilt), 0);
    const loop = tightRound([...fleshUnder(flesh, through, along, aside), ...cutOf(thing, through, along, aside)]);
    const spot = ({ along: far, before }: Flat, side: number, off: Vector3) => spotIn(through.add(along.scale(far)).add(aside.scale((side * WIDE) / 2)).add(new Vector3(0, 0, before)).add(off), from);
    const way = (direction: Vector3) => wayIn(direction, from).normalize();
    loop.forEach((here, index) => {
      const next = loop[(index + 1) % loop.length] as Flat;
      // Round it goes counter-clockwise, so what is out is on its right.
      const out = along.scale(next.before - here.before).add(new Vector3(0, 0, here.along - next.along)).normalize();
      const over = out.scale(THICK);
      face([spot(here, -1, over), spot(here, 1, over), spot(next, 1, over), spot(next, -1, over)], way(out));
      for (const side of [-1, 1]) face([spot(here, side, Vector3.Zero()), spot(here, side, over), spot(next, side, over), spot(next, side, Vector3.Zero())], way(aside.scale(side)));
    });
  }
  data.positions = positions;
  data.normals = normals;
  data.indices = indices;
  const mesh = new Mesh("straps", scene);
  data.applyToMesh(mesh);
  // As a model's mesh is, it is mirrored by itself, since copies of it can't be.
  mesh.scaling.z = -1;
  const material = new PBRMaterial("straps", scene);
  material.albedoColor = LEATHER;
  material.metallic = 0;
  material.roughness = 0.8;
  material.sideOrientation = Material.ClockWiseSideOrientation;
  mesh.material = material;
  return { meshes: [{ ...sharedMesh(mesh), local: Matrix.Identity() }], corners: [], length: 0, string: null };
}

/** The flesh and clothes that a strap this wide lies over. */
function fleshUnder(flesh: readonly Vector3[], through: Vector3, along: Vector3, aside: Vector3): readonly Flat[] {
  return flesh.flatMap((point) => {
    const off = point.subtract(through);
    return Math.abs(Vector3.Dot(off, aside)) <= WIDE / 2 ? [{ along: Vector3.Dot(off, along), before: point.z }] : [];
  });
}

/** Where the strap's own plane cuts through the faces of a thing: its outline there. */
function cutOf(thing: readonly Triangle[], through: Vector3, along: Vector3, aside: Vector3): readonly Flat[] {
  return thing.flatMap((corners) => {
    const off = corners.map((corner) => Vector3.Dot(corner.subtract(through), aside));
    return corners.flatMap((corner, index) => {
      const next = (index + 1) % corners.length;
      const [here, there] = [off[index] as number, off[next] as number];
      if (here > 0 === there > 0) return [];
      const spot = Vector3.Lerp(corner, corners[next] as Vector3, here / (here - there));
      return [{ along: Vector3.Dot(spot.subtract(through), along), before: spot.z }];
    });
  });
}

/** What a line pulled tight round all of these goes along, counter-clockwise: their convex hull. */
export function tightRound(spots: readonly Flat[]): readonly Flat[] {
  const sorted = spots.toSorted((one, other) => one.along - other.along || one.before - other.before);
  const half = (ordered: readonly Flat[]) => {
    const kept: Flat[] = [];
    for (const spot of ordered) {
      while (kept.length > 1 && turn(kept.at(-2) as Flat, kept.at(-1) as Flat, spot) <= 0) kept.pop();
      kept.push(spot);
    }
    return kept.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.toReversed())];
}

/** More than 0 where the way from one spot over another to a third turns left. */
function turn(from: Flat, over: Flat, to: Flat): number {
  return (over.along - from.along) * (to.before - from.before) - (over.before - from.before) * (to.along - from.along);
}
