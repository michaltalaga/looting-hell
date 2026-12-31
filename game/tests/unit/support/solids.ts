import type { AbstractMesh } from "@babylonjs/core";
import { Matrix, Mesh, Vector3 } from "@babylonjs/core";
import { engineMatrix, engineVector } from "../../../src/presentation/battle/babylon/engineSpace";
import { heldModelOf } from "../../../src/presentation/battle/babylon/heldMeshes";
import type { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import type { HeldPart } from "../../../src/presentation/battle/fighterFigure";
import type { CampBand } from "../../../src/presentation/camp/people/campBand";
import type { CampPose, HeldThing } from "../../../src/presentation/camp/people/campPose";
import { bitten } from "../../../src/presentation/camp/people/bitten";
import { bodyPointsOf } from "../../../src/presentation/figures/bodyPoints";
import type { HeldModel } from "../../../src/presentation/figures/heldModel";
import { fitMatrix } from "../../../src/presentation/figures/heldModel";
import { inThrees } from "../../../src/presentation/space/box";
import type { Place } from "../../../src/presentation/space/matrix";
import { spotIn } from "../../../src/presentation/space/matrix";
import type { Spot } from "../../../src/presentation/space/vector3";

/** Two things are in each other where their surfaces are in the same small cube, this wide, in metres. */
const CUBE = 0.05;
/** Points on a face lie no further apart than this, in metres. */
const CLOSE = 0.03;
/** The camp and the road reach no further than this many cubes from their middle. */
const FURTHEST = 4096;
const HIGHEST = 512;

/** The small cubes that something's surface is in. */
export type Solid = ReadonlySet<number>;

/** Surfaces, wherever they are put: found by the engine's own sums, so that no mistake in the game's is shared. */
export function solidOf(points: ArrayLike<number>, place: Place = Matrix.Identity()): Solid {
  const world = engineMatrix(place);
  const cubes = new Set<number>();
  for (let at = 0; at < points.length; at += 3) {
    Vector3.TransformCoordinatesFromFloatsToRef(points[at]!, points[at + 1]!, points[at + 2]!, world, POINT);
    cubes.add(((Math.floor(POINT.x / CUBE) + FURTHEST) * 2 * FURTHEST + Math.floor(POINT.z / CUBE) + FURTHEST) * HIGHEST + Math.floor(POINT.y / CUBE) + 8);
  }
  return cubes;
}

const POINT = new Vector3();

/** The ground that something is over, in cubes: from where to where it reaches. */
interface Reach {
  readonly x: readonly [from: number, to: number];
  readonly z: readonly [from: number, to: number];
}

/** What has been measured already: a building is compared with everybody at every look. */
const REACHES = new WeakMap<Solid, Reach>();

function reachOf(solid: Solid): Reach {
  const known = REACHES.get(solid);
  if (known) return known;
  let [fromX, toX, fromZ, toZ] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const cube of solid) {
    const column = Math.floor(cube / HIGHEST);
    const z = column % (2 * FURTHEST);
    const x = (column - z) / (2 * FURTHEST);
    fromX = Math.min(fromX, x);
    toX = Math.max(toX, x);
    fromZ = Math.min(fromZ, z);
    toZ = Math.max(toZ, z);
  }
  const reach: Reach = { x: [fromX, toX], z: [fromZ, toZ] };
  REACHES.set(solid, reach);
  return reach;
}

const meet = ([from, to]: readonly [number, number], [otherFrom, otherTo]: readonly [number, number]): boolean => from <= otherTo && otherFrom <= to;

/** In how many cubes two surfaces both are. Most things in a camp are far from each other, so that is looked at first. */
export function shared(one: Solid, other: Solid): number {
  const [reach, otherReach] = [reachOf(one), reachOf(other)];
  if (!meet(reach.x, otherReach.x) || !meet(reach.z, otherReach.z)) return 0;
  const [few, many] = one.size < other.size ? [one, other] : [other, one];
  let count = 0;
  for (const cube of few) if (many.has(cube)) count += 1;
  return count;
}

/** What of something is further than this from all of these spots, in metres. */
export function awayFrom(solid: Solid, spots: readonly Spot[], far: number): Solid {
  const from = spots.map(engineVector);
  return new Set([...solid].filter((cube) => {
    const [column, high] = [Math.floor(cube / HIGHEST), (cube % HIGHEST) - 8];
    const z = column % (2 * FURTHEST);
    POINT.set((column - z) / (2 * FURTHEST) - FURTHEST, high, z - FURTHEST).addInPlaceFromFloats(0.5, 0.5, 0.5).scaleInPlace(CUBE);
    return from.every((spot) => Vector3.Distance(spot, POINT) > far);
  }));
}

/** What of something isn't at this height: whatever lies on a floor or is drawn over it is in the same cubes as that floor. */
export function offFloor(solid: Solid, height: number): Solid {
  return new Set([...solid].filter((cube) => Math.abs(((cube % HIGHEST) - 8 + 0.5) * CUBE - height) > CUBE));
}

/** Points all over the faces of these meshes, as they are placed: at every place, where one stands in several. */
export function surfaceOf(meshes: readonly AbstractMesh[], placesOf: (mesh: AbstractMesh) => readonly Place[] = everyPlaceOf): readonly number[] {
  return meshes.flatMap((mesh) => {
    const [corners, faces] = [mesh.getVerticesData("position"), mesh.getIndices()];
    if (!corners || !faces) return [];
    return placesOf(mesh).map(engineMatrix).flatMap((world) => {
      const corner = (at: number) => Vector3.TransformCoordinates(Vector3.FromArray(corners, faces[at]! * 3), world);
      return Array.from({ length: faces.length / 3 }, (_, face) => pointsOn(corner(face * 3), corner(face * 3 + 1), corner(face * 3 + 2))).flat();
    });
  });
}

/** Where a mesh is drawn: in one place, or in each that its copies stand in. */
export function everyPlaceOf(mesh: AbstractMesh): readonly Matrix[] {
  const own = mesh.computeWorldMatrix(true);
  return mesh instanceof Mesh && mesh.thinInstanceCount > 0 ? mesh.thinInstanceGetWorldMatrices().map((copy) => copy.multiply(own)) : [own];
}

/** Points all over a face between three corners, three numbers each. */
export function pointsOn(a: Vector3, b: Vector3, c: Vector3): readonly number[] {
  const [along, across] = [b.subtract(a), c.subtract(a)];
  const steps = Math.max(1, Math.ceil(Math.max(along.length(), across.length(), Vector3.Distance(b, c)) / CLOSE));
  const points: number[] = [];
  for (let u = 0; u <= steps; u += 1) for (let v = 0; v <= steps - u; v += 1) points.push(...a.add(along.scale(u / steps)).addInPlace(across.scale(v / steps)).asArray());
  return points;
}

/** Someone as they are drawn at a moment: their body, with the pack on their back, and what they hold in their hands. */
export interface Drawn {
  readonly body: Solid;
  readonly held: Solid;
  readonly at: Spot;
}

/** How something held sits at the bone it goes with. */
function fitOf(part: HeldPart, model: HeldModel) {
  const fit = fitMatrix(part, model.length);
  return part.fitted === "bitten" ? bitten(model).multiply(fit) : fit;
}

/** Everybody of a band as the graphics card puts them, flesh, clothes and all, from the model files the game ships. */
export class DrawnBand {
  private readonly library: ModelLibrary;
  private readonly models = new Map<string, { readonly surface: readonly number[]; readonly model: HeldModel }>();

  constructor(library: ModelLibrary) {
    this.library = library;
  }

  /** Has what these hold ready to be put in their hands. */
  async load(held: readonly HeldPart[]): Promise<void> {
    for (const { model: url } of held) {
      if (this.models.has(url)) continue;
      const model = heldModelOf(await this.library.get(url), () => undefined);
      const local = new Map(model.pieces.map(({ mesh, local: place }) => [mesh as AbstractMesh, place]));
      this.models.set(url, { model, surface: surfaceOf([...local.keys()], (mesh) => [local.get(mesh)!]) });
    }
  }

  /** `inHandsOf`: what each has in their hands; when left out, or "as drawn", all they hold is looked at where it is drawn, also on its way to the ground and there. */
  now({ poses }: Pick<CampBand, "poses">, inHandsOf: (pose: CampPose) => readonly HeldPart[] | "as drawn" = () => "as drawn"): readonly Drawn[] {
    return poses.map((pose) => {
      const drawn = ({ part, at }: HeldThing) => [...solidOf(this.models.get(part.model)!.surface, at)];
      const inTheirHands = inHandsOf(pose);
      const isWorn = ({ part }: HeldThing) => part.fitted === "worn";
      return {
        body: new Set([...solidOf(bodyPointsOf(pose.body, pose.figure.show).as(pose.body.rows.read(pose.row)), pose.placement), ...pose.held.filter(isWorn).flatMap(drawn)]),
        held: inTheirHands !== "as drawn" ? this.inHands(inTheirHands, pose) : new Set(pose.held.filter((thing) => !isWorn(thing)).flatMap(drawn)),
        at: pose.placement.getTranslation(),
      };
    });
  }

  /** Points all over something that somebody holds, where it is drawn. */
  pointsOf({ part, at }: HeldThing): readonly Spot[] {
    return inThrees(this.models.get(part.model)!.surface).map((point) => spotIn(point, at));
  }

  /** These things in the hands of somebody whose body is held so. */
  inHands(parts: readonly HeldPart[], { body, row, placement }: Pick<CampPose, "body" | "row" | "placement">): Solid {
    const held = body.rows.read(row);
    return new Set(parts.flatMap((part) => {
      const { surface, model } = this.models.get(part.model)!;
      const socket = body.rows.socketOf(held, part.bone);
      return socket ? [...solidOf(surface, fitOf(part, model).multiply(socket).multiply(placement))] : [];
    }));
  }
}
