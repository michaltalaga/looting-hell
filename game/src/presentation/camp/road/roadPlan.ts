import { CEMETERY_END } from "./cemetery";
import type { GroundPoint, Standing } from "./ground";

/** A building's plot by the road. */
export interface RoadPlot extends Standing {
  /** The building's id. */
  readonly id: string;
  /** How many times its made size it is drawn: those far up the road a little larger, so they can still be made out. */
  readonly scale: number;
}

/** What lines the road: a building, and whether the wounded are looked after there. */
export interface RoadsideBuilding {
  readonly id: string;
  readonly heals: boolean;
}

/** The lie of a camp: the road from the gathering place over the bridge and up to the gate, the plots beside it, and the ground's height everywhere. */
export interface RoadPlan {
  /** The road's middle, from the viewer to the gate. */
  readonly road: readonly GroundPoint[];
  readonly plots: readonly RoadPlot[];
  readonly bridge: Standing;
  readonly gate: Standing;
  /** The end of the gate's tunnel, where Hell glows. */
  readonly throat: GroundPoint;
  heightAt(at: GroundPoint): number;
}

/** The stream between the gathering place and the hill: where it crosses the road, how wide it is and how deep its bed lies, in metres. */
export const STREAM = { z: 12.5, halfWidth: 2.6, bank: 1.6, depth: 1.9, bend: 0.045 } as const;
/** Behind the cemetery the stream swings away from the viewer, for the hut and the yard of whoever digs the graves to have room: round where, how far to either side, and how far at most, in metres. */
const SWINGS_OUT = { x: -25.5, reach: 13, by: 3 } as const;
/** The bridge over it: how long it is, how far its walls stand to either side of its middle, how far in from there the posts at their ends reach (`wall`), how far all of it reaches, and how high its ends and its middle are to walk on, in metres. */
export const BRIDGE = { long: 8.4, half: 2.15, wall: 0.66, reach: 2.9, ends: 0.13, middle: 0.88 } as const;
/** The hill Hell's gate stands on: where it starts to rise, where it is level again, how high, and how much the slope steepens on the way. */
const HILL = { foot: 16, top: 66, height: 16, steepening: 1.1 } as const;
/** Where the gate's own hill begins, in metres: the ground is level from here on. */
export const GATE_FOOT = HILL.top;
/** Hell's gate, itself a hill that shuts the valley from side to side: where its middle stands, and how far behind that its tunnel ends, where it glows, in metres. */
const GATE = { z: 75, throat: 6 } as const;
/** The sides of the valley: how far from its middle they start to rise, how steeply, in metres a metre squared, and how ragged their tops are, as a share of their height. */
const SIDES = { from: 20, rise: 0.03, ragged: 0.7 } as const;
/** On the left, on the viewer's side of the stream, the valley is wide enough for the cemetery, and this much more, in metres; beyond the stream it narrows again, from here to here along the road. */
const WIDENED = { beyondGraves: 5, whole: 9, gone: 30 } as const;
/** The road's bends, by their middles: straight over the bridge, then winding up. */
const BENDS: readonly GroundPoint[] = [
  { x: 0, z: -40 },
  { x: 0, z: -12 },
  { x: 0, z: 6 },
  { x: 0, z: 18 },
  { x: 2.3, z: 25 },
  { x: -2.3, z: 34 },
  { x: 2, z: 43 },
  { x: -1.2, z: 52 },
  { x: 0, z: 60 },
  { x: 0, z: 68 },
  { x: 0, z: 84 },
];
/** How many points the road has between two bends. */
const ROAD_STEPS = 8;
/** The healer's plot, beside the gathering place, so that the wounded lie near the others. */
const HEALER: Omit<RoadPlot, "id"> = { x: -13.2, z: 5.2, turn: 38, scale: 1 };
/** The plots up the road, on its right and left in turn: where the first is, how far on the next, how far from the road, how much nearer it each one is, how far its front turns to the viewer, and how much larger each is drawn. */
const ROADSIDE = { from: 23, apart: 6.7, off: 10.6, drawIn: 0.35, turned: 24, growth: 0.04 } as const;
/** Ground made level for a building: flat this far from its middle, and sloping back into the hill by this far. */
const LEVELLED = { flat: 3.8, until: 8 } as const;

/** Lays the camp out along its road, its buildings in the order given, the healer's by the gathering place. */
export function layRoad(buildings: readonly RoadsideBuilding[]): RoadPlan {
  const road = smoothed(BENDS);
  const healer = buildings.find(({ heals }) => heals);
  const others = buildings.filter((building) => building !== healer);
  const plots = [...(healer ? [{ id: healer.id, ...HEALER }] : []), ...others.map(({ id }, index) => roadsidePlot(id, index, road))];
  const levels = plots.map((plot) => ({ plot, height: hillAt(plot) }));
  const gate = { x: 0, z: GATE.z, turn: 0 };
  return {
    road,
    plots,
    bridge: { x: 0, z: STREAM.z, turn: 0 },
    gate,
    throat: { x: gate.x, z: gate.z + GATE.throat },
    heightAt(at) {
      const hill = hillAt(at);
      const levelled = levels.reduce((height, level) => height + (level.height - height) * levelledBy(Math.hypot(at.x - level.plot.x, at.z - level.plot.z)), hill);
      return levelled - STREAM.depth * inStream(at);
    },
  };
}

/** How far from the road's middle a place is, counting across the road. */
export function offRoad(road: readonly GroundPoint[], at: GroundPoint): number {
  return Math.abs(at.x - roadAcross(road, at.z));
}

/** How deep in the stream's bed a place is, from 0 on its banks to 1 at the bottom. */
export function inStream(at: GroundPoint): number {
  return 1 - eased((Math.abs(fromStream(at)) - STREAM.halfWidth) / STREAM.bank);
}

/** How high the bridge is to walk on, in metres; null beside it, so far from its middle. */
export function deckAt({ bridge }: Pick<RoadPlan, "bridge">, { x, z }: GroundPoint, beside: number = BRIDGE.half): number | null {
  const along = Math.abs(z - bridge.z) / (BRIDGE.long / 2);
  return along > 1 || Math.abs(x - bridge.x) > beside ? null : BRIDGE.ends + (BRIDGE.middle - BRIDGE.ends) * (1 - along ** 2);
}

/** How far past the middle of the winding stream a place is, in metres: less than 0 on the viewer's side. */
export function fromStream({ x, z }: GroundPoint): number {
  const swings = Math.cos((Math.min(1, Math.abs(x - SWINGS_OUT.x) / SWINGS_OUT.reach) * Math.PI) / 2) ** 2;
  return z - STREAM.z - STREAM.bend * x * Math.sin(x * 0.21) - SWINGS_OUT.by * swings;
}

/** How far past the foot of the valley's side a place is, in metres: less than 0 on the ground between the two. */
export function pastFoot({ x, z }: GroundPoint): number {
  if (x >= 0) return x - SIDES.from;
  const wider = WIDENED.beyondGraves - CEMETERY_END - SIDES.from;
  return -x - SIDES.from - wider * (1 - eased((z - WIDENED.whole) / (WIDENED.gone - WIDENED.whole)));
}

function roadsidePlot(id: string, index: number, road: readonly GroundPoint[]): RoadPlot {
  const side = index % 2 === 0 ? 1 : -1;
  const z = ROADSIDE.from + index * ROADSIDE.apart;
  const at = { x: roadAcross(road, z) + side * (ROADSIDE.off - index * ROADSIDE.drawIn), z };
  return { id, ...at, turn: -side * ROADSIDE.turned, scale: 1 + index * ROADSIDE.growth };
}

/** The hill's height before anything was levelled on it. */
function hillAt({ x, z }: GroundPoint): number {
  const up = Math.max(0, Math.min(1, (z - HILL.foot) / (HILL.top - HILL.foot)));
  const beyond = Math.max(0, pastFoot({ x, z }));
  const crags = 1 + SIDES.ragged * (Math.sin(z * 0.31 + x * 0.11) * 0.5 + Math.sin(z * 0.83 - x * 0.27 + 2) * 0.3 + Math.sin(z * 1.9 + x * 0.6) * 0.2);
  return HILL.height * up ** HILL.steepening + SIDES.rise * beyond ** 2 * crags;
}

function levelledBy(distance: number): number {
  return 1 - eased((distance - LEVELLED.flat) / (LEVELLED.until - LEVELLED.flat));
}

/** From 0 to 1 with no corner at either end. */
function eased(share: number): number {
  const held = Math.max(0, Math.min(1, share));
  return held * held * (3 - 2 * held);
}

function roadAcross(road: readonly GroundPoint[], z: number): number {
  const next = road.findIndex((point) => point.z >= z);
  const to = road[next === -1 ? road.length - 1 : next];
  const from = road[next <= 0 ? 0 : next - 1];
  if (!from || !to) return 0;
  const share = to.z === from.z ? 0 : Math.max(0, Math.min(1, (z - from.z) / (to.z - from.z)));
  return from.x + (to.x - from.x) * share;
}

/** A line through every bend with no corners (Catmull-Rom). */
function smoothed(bends: readonly GroundPoint[]): readonly GroundPoint[] {
  const at = (index: number) => bends[Math.max(0, Math.min(bends.length - 1, index))] as GroundPoint;
  return bends.flatMap((_, index) => {
    if (index === bends.length - 1) return [at(index)];
    const [before, from, to, after] = [at(index - 1), at(index), at(index + 1), at(index + 2)];
    return Array.from({ length: ROAD_STEPS }, (__, step) => {
      const t = step / ROAD_STEPS;
      const along = (axis: "x" | "z") => 0.5 * (2 * from[axis] + (to[axis] - before[axis]) * t + (2 * before[axis] - 5 * from[axis] + 4 * to[axis] - after[axis]) * t ** 2 + (3 * from[axis] - before[axis] - 3 * to[axis] + after[axis]) * t ** 3);
      return { x: along("x"), z: along("z") };
    });
  });
}
