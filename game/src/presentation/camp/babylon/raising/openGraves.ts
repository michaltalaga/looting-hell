import type { Vector3 } from "@babylonjs/core";
import type { GraveWork, Lump, Spot } from "../../road/graveWork";
import { FILLED, heapOf, holeOf, looseOf, lumpAt, MARKER_TAKES, markerOf, moundOf, OPEN, rimOf } from "../../road/graveWork";
import { besideOf } from "../../road/ground";
import type { CampModels, Thing } from "../campModels";
import type { Opening } from "../groundOpenings";
import type { Strike } from "./construction";
import { isDrawn, PiecedMesh } from "./piecedMesh";
import type { Triple } from "./pieces";
import type { PieceRoom, Pose } from "./ways";
import { poseOf, secondsOf, strikesAt } from "./ways";

/** The models a grave is dug and filled in with: the hole itself, all under the ground, what lies thrown out of it, and the lumps that fill it. */
export interface GraveModels {
  readonly pit: string;
  readonly heap: string;
  readonly earth: string;
}

/** A grave that is open, or that somebody works at. */
export interface OpenGrave {
  readonly at: Omit<Thing, "model">;
  /** The model of what will mark it, with its mound; null while nobody is to lie there. */
  readonly marker: string | null;
  readonly work: GraveWork;
}

/** Told of what goes on at the graves. */
export interface GraveListener {
  /** Some earth fell, or something was put up. */
  strike(strike: Strike): void;
  /** Something moved. */
  stir(): void;
  /** A grave is as it will stay. */
  filled(): void;
}

/** What a grave is made of, each a model with pieces of its own. */
type Part = keyof GraveModels | "mound";
const PARTS: readonly Part[] = ["pit", "heap", "earth", "mound"];

interface Site {
  grave: OpenGrave;
  /** Its parts whose pieces move, once their models are there. */
  readonly pieced: Map<Part, PiecedMesh>;
  /** How far the work was when its pieces were last laid; null once some are new. */
  laid: GraveWork | null;
}

/** The ground is cut away over the hole as far as this from its middle, sideways and lengthways: within its walls, as thick as they are, in metres (`HOLE` in `pipeline/camp/cemetery.py`). */
const OPENS = { wide: 0.43, long: 1.21 } as const;
/** So many strips of the ground go one after another as it is dug: as many as there are lumps in a layer. */
const STRIPS = 4;
/** The rim round the hole is this far down before it rises, just under the ground, in metres. */
const RIM = 0.055;
/** Thrown earth rises this much over the straight way to where it lands, in metres. */
const THROWN = 0.35;
/** Where earth lands on the heap and on the mound, and where a spade is that can't be seen, on the grave's own axes, in metres. */
const SPOTS: Readonly<Record<Exclude<Spot, "hole">, Triple>> = { spade: [0.1, 0.8, 0.6], heap: [-0.78, 0.45, 0.2], mound: [0, 0.25, 0.1] };
/** Lumps lie side by side on a spade, so far apart, in metres. */
const SIDE_BY_SIDE = 0.12;
/** How wide the earth of one lump is where it lands, in metres. */
const LUMP = 0.5;

const STILL: Triple = [0, 0, 0];
const evenly = (size: number): Triple => [size, size, size];
const middleOf = ({ low, high }: PieceRoom): Triple => [(low[0] + high[0]) / 2, (low[1] + high[1]) / 2, (low[2] + high[2]) / 2];
const plus = (one: Triple, other: Triple, times = 1): Triple => [one[0] + other[0] * times, one[1] + other[1] * times, one[2] + other[2] * times];

/**
 * The graves that are dug and filled in before the player's eyes: holes in the ground, whose earth goes out of them and
 * back lump by lump, on the spade of whoever digs. How far each has got is told from outside.
 */
export class OpenGraves {
  private readonly models: CampModels;
  private readonly shapes: GraveModels;
  private readonly hear: GraveListener;
  private readonly sites = new Map<number, Site>();
  private opened = "[]";

  constructor(models: CampModels, shapes: GraveModels, hear: GraveListener) {
    this.models = models;
    this.shapes = shapes;
    this.hear = hear;
  }

  /** Has a grave, by its number, be as far as this: from now on it is seen here. */
  show(number: number, grave: OpenGrave): void {
    const site = this.sites.get(number);
    // Filled in, it is as good as untouched for whoever is to lie there next.
    if (site && !this.isStillThat(site.grave, grave)) this.remove(number);
    const kept = this.sites.get(number);
    if (kept) kept.grave = grave;
    else this.sites.set(number, { grave, pieced: new Map(), laid: null });
    for (const part of PARTS) {
      const model = part === "mound" ? grave.marker : this.shapes[part];
      if (model && isSeen(part, grave)) this.models.place(nameOf(number, part), { ...grave.at, model });
      else this.drop(number, part);
    }
  }

  /** Whether a grave is, or was, dug or filled in here. */
  has(number: number): boolean {
    return this.sites.has(number);
  }

  /** What the mounds of those that are filled in for good are put down under, each with what marks it. */
  get mounds(): readonly string[] {
    return [...this.sites].flatMap(([number, { grave }]) => (isDone(grave.work) ? [nameOf(number, "mound")] : []));
  }

  /** The points of a grave furthest out on every side: of the hole and its heap, and of the mound once it is filled. None until its models have loaded. */
  outlineOf(number: number): readonly Vector3[] {
    const site = this.sites.get(number);
    return site ? this.models.outlineOf(nameOf(number, isDone(site.grave.work) ? "mound" : "heap")) : [];
  }

  /** Has only these graves be here. */
  keepOnly(kept: (number: number) => boolean): void {
    for (const number of [...this.sites.keys()]) if (!kept(number)) this.remove(number);
  }

  /** Puts all earth where it is by now; `bladeAt`: where the spade of whoever digs is, null while that can't be seen. */
  update(bladeAt: Vector3 | null): void {
    for (const [number, site] of this.sites) this.lay(number, site, bladeAt);
  }

  /** Where the ground is cut away for the holes; null while that hasn't changed since the last time. */
  openings(): readonly Opening[] | null {
    const openings = [...this.sites].flatMap(([number, { grave: { at, work } }]) => {
      const open = holeOf(work, STRIPS, STRIPS * 3);
      const hasWalls = this.models.meshesOf(nameOf(number, "pit"))?.some(isDrawn) ?? false;
      return open > 0 && hasWalls ? [stripOf(at, open)] : [];
    });
    const opened = JSON.stringify(openings);
    if (opened === this.opened) return null;
    this.opened = opened;
    return openings;
  }

  private isStillThat(before: OpenGrave, now: OpenGrave): boolean {
    const isAnew = before.work.dug > now.work.dug || before.work.filled > now.work.filled;
    return !isAnew && JSON.stringify(before.at) === JSON.stringify(now.at) && (before.marker === null || before.marker === now.marker);
  }

  private remove(number: number): void {
    this.sites.delete(number);
    for (const part of PARTS) this.models.remove(nameOf(number, part));
  }

  private drop(number: number, part: Part): void {
    this.sites.get(number)?.pieced.delete(part);
    this.models.remove(nameOf(number, part));
  }

  private lay(number: number, site: Site, bladeAt: Vector3 | null): void {
    const { grave: { work, marker }, pieced } = site;
    if (isWaiting(work) && marker === null && pieced.size === 0) return;
    for (const part of PARTS) if (!pieced.has(part)) this.begin(number, part, site);
    const before = site.laid;
    if (before && before.dug === work.dug && before.filled === work.filled) return;
    site.laid = work;
    for (const [part, mesh] of pieced) {
      LAID[part](mesh, work, before ?? work, bladeAt && mesh.fromWorld(bladeAt), (strike) => this.hear.strike(strike));
      mesh.show();
    }
    this.hear.stir();
    if (!isDone(work) || !before || isDone(before)) return;
    pieced.get("mound")?.release();
    pieced.clear();
    this.hear.filled();
  }

  /** Takes a part apart, once its model is there. */
  private begin(number: number, part: Part, site: Site): void {
    const mesh = this.models.meshesOf(nameOf(number, part))?.find(isDrawn);
    if (!mesh || isDone(site.grave.work)) return;
    // Measured while it is whole: its pieces move from now on.
    this.models.outlineOf(nameOf(number, part));
    site.pieced.set(part, new PiecedMesh(mesh));
    site.laid = null;
  }
}

const nameOf = (number: number, part: Part) => `grave ${number} ${part}`;
const isDone = ({ filled }: GraveWork): boolean => filled >= FILLED.filled;
const isWaiting = ({ dug, filled }: GraveWork): boolean => dug >= OPEN.dug && filled === 0;

/** Whether a part of a grave is anywhere to be seen, or soon will be. */
function isSeen(part: Part, { work, marker }: OpenGrave): boolean {
  if (part === "mound") return marker !== null;
  return !isDone(work) && (part !== "earth" || marker !== null || !isWaiting(work));
}

/** The ground over a grave, from its foot on, as far as this share of its length. */
function stripOf(at: OpenGrave["at"], share: number): Opening {
  const { wide, long } = OPENS;
  const head = long - 2 * long * share;
  return ([[-wide, long], [wide, long], [wide, head], [-wide, head]] as const).map(([x, out]) => {
    const corner = besideOf(at, { x, out, turn: 0 });
    return { x: corner.x, z: corner.z };
  });
}

/** Lays the pieces of a part as they are when the work is so far, and says what struck the ground since it was as far as `before`. */
type Laying = (mesh: PiecedMesh, work: GraveWork, before: GraveWork, blade: Triple | null, strike: (strike: Strike) => void) => void;

const LAID: Readonly<Record<Part, Laying>> = {
  pit: (mesh, work) => {
    const down = RIM * (rimOf(work) - 1);
    mesh.pieces.forEach((_, index) => mesh.pose(index, { about: STILL, size: evenly(1), tip: 0, by: [0, down, 0] }));
  },

  heap: (mesh, work) => {
    const high = heapOf(work);
    const loose = inTurn(mesh, (way) => way !== "heap");
    mesh.pieces.forEach(({ way, room }, index) => {
      if (way === "heap") put(mesh, index, high, { about: STILL, size: [1, high, 1], tip: 0, by: STILL });
      else put(mesh, index, looseOf(work, loose.get(index) ?? 0), { about: middleOf(room), size: evenly(looseOf(work, loose.get(index) ?? 0)), tip: 0, by: [0, -room.low[1] * (1 - high), 0] });
    });
  },

  earth: (mesh, work, before, blade, strike) => {
    const all = mesh.pieces.length;
    for (const [index, nth] of orderOf(mesh, () => true)) {
      const { room } = mesh.pieces[index] as PiecedMesh["pieces"][number];
      const [lump, was] = [lumpAt(work, nth, all), lumpAt(before, nth, all)];
      const place = (spot: Spot): Triple => (spot === "hole" ? middleOf(room) : spot === "spade" ? plus(blade ?? SPOTS.spade, [SIDE_BY_SIDE, 0, 0], (nth % 2) - 0.5) : SPOTS[spot]);
      put(mesh, index, lump.size, { about: middleOf(room), size: evenly(lump.size), tip: 0, by: plus(onItsWay(lump, place(lump.from), place(lump.to)), middleOf(room), -1) });
      if (was.flies && !lump.flies) strike({ way: "heap", direction: "up", at: mesh.inWorld(place(was.to)), wide: LUMP });
    }
  },

  mound: (mesh, work, before, _blade, strike) => {
    const swollen = moundOf(work);
    const marks = inTurn(mesh, (way) => way !== "heap");
    mesh.pieces.forEach(({ way, room }, index) => {
      if (way === "heap") {
        put(mesh, index, swollen, { about: STILL, size: [1, swollen, 1], tip: 0, by: STILL });
        return;
      }
      const lasts = secondsOf(way, "up") / MARKER_TAKES;
      const [there, was] = [work, before].map((each) => within((markerOf(each) - (marks.get(index) ?? 0) * (1 - lasts)) / lasts)) as [number, number];
      put(mesh, index, there, there === 1 ? null : poseOf(way, "up", there, room));
      const strikes = strikesAt(way, "up");
      const { low, high } = room;
      if (was < strikes && there >= strikes) strike({ way, direction: "up", at: mesh.inWorld([(low[0] + high[0]) / 2, way === "rise" ? 0 : low[1], (low[2] + high[2]) / 2]), wide: Math.max(high[0] - low[0], high[2] - low[2]) });
    });
  },
};

const within = (value: number): number => Math.min(1, Math.max(0, value));

/** Has a piece be so, in its place without a pose, or out of sight if there is nothing of it. */
function put(mesh: PiecedMesh, index: number, size: number, pose: Pose | null): void {
  if (size <= 0) mesh.hide(index);
  else if (pose) mesh.pose(index, pose);
  else mesh.rest(index);
}

/** Where a lump is on its way from one spot to another. */
function onItsWay({ gone, flies }: Lump, from: Triple, to: Triple): Triple {
  const [x, y, z] = plus(from, plus(to, from, -1), gone);
  return [x, y + (flies ? THROWN * 4 * gone * (1 - gone) : 0), z];
}

/** The pieces that go some ways, by their numbers, and how manieth each one's turn is. */
function orderOf({ pieces }: PiecedMesh, goes: (way: Strike["way"]) => boolean): ReadonlyMap<number, number> {
  const all = pieces.flatMap(({ way, turn }, index) => (goes(way) ? [{ index, turn }] : [])).toSorted((one, other) => one.turn - other.turn);
  return new Map(all.map(({ index }, nth) => [index, nth]));
}

/** The same, from 0 for the first to 1 for the last. */
function inTurn(mesh: PiecedMesh, goes: (way: Strike["way"]) => boolean): ReadonlyMap<number, number> {
  const order = orderOf(mesh, goes);
  return new Map([...order].map(([index, nth]) => [index, nth / Math.max(1, order.size - 1)]));
}
