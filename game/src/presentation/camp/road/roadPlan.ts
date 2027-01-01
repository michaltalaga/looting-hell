import type { CampPlaceModel } from "../../../application/view/campGrowthModel";
import { eased, shareOf } from "../../../domain/shares";
import { CEMETERY, CEMETERY_END } from "./cemetery";
import { FIRST_GRAVES, FIRST_GRAVES_GROUND } from "./firstGraves";
import type { Graveyard } from "./graveyard";
import { afterwards } from "./graveyard";
import type { GroundPoint, Standing } from "./ground";

/** A building's plot by the road. */
export interface RoadPlot extends Standing {
  /** The building's id. */
  readonly id: string;
  /** How many times its made size it is drawn. */
  readonly scale: number;
}

/** What lines the road: a building, whether the wounded are looked after there, and how many times its made size it is drawn, if it isn't as large as that. */
export interface RoadsideBuilding {
  readonly id: string;
  readonly heals: boolean;
  readonly scale?: number;
}

/** The lie of a camp: the road from the viewer over the bridge and up to the gate, where by it the band gathers, the plots beside it, where the dead lie, and the ground's height everywhere. */
export interface RoadPlan {
  /** Which of the places a camp may be in this is, counted from the gate; `BEFORE_CAMP` while there is no camp yet. */
  readonly site: number;
  /** The middle of where the band gathers. */
  readonly gathers: GroundPoint;
  /** Where whoever comes from the gate leaves the road for the camp. */
  readonly leaves: GroundPoint;
  /** How far up the road the level ground of the camp ends, in metres. */
  readonly levelFrom: number;
  readonly graveyard: Graveyard;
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
/** Where a band's camp may be, by how far up the road the middle of it is, in metres: right before the gate first, as `growth.json` has it, and by the stream at last. */
export const CAMPSITES = [44, 28, 0] as const;
const BY_THE_STREAM = CAMPSITES.length - 1;
/** In place of one of those while nobody but the band is there: it stands right before the gate then, its middle so far up the road, in metres. */
export const BEFORE_CAMP = -1;
const BEFORE_THE_GATE = 61;
/** Ground that the camp stands on up on the hill, made level: so far from its middle, and so far until it is the hill again, in metres; across the road it reaches further, as many times. */
const TERRACES: Readonly<Record<number, { readonly flat: number; readonly until: number; readonly wider: number }>> = { 0: { flat: 9, until: 17, wider: 1.25 }, 1: { flat: 7, until: 12, wider: 1.6 } };
/** Whoever comes from the gate leaves the road so far above the middle of the camp, in metres: by the stream that is just past the bridge. Right before the gate, they do as soon as they are out of it. */
const LEAVES_ABOVE = 7.7;
const OUT_OF_THE_GATE = HILL.top - 1;
/** The healer's plot, beside the gathering place, so that the wounded lie near the others: from the middle of the camp. */
const HEALER: Standing = { x: -13.2, z: 5.2, turn: 38 };
/** The plots up the road in the order they are taken, from the gate down, as the camp moves down to make room: how far up, on which side, and how far from the road's middle, in metres. */
const ROADSIDE = [
  { z: 57, side: 1, off: 13 },
  { z: 58.5, side: -1, off: 13.6 },
  { z: 38, side: 1, off: 11.6 },
  { z: 43.3, side: -1, off: 11.8 },
  { z: 23, side: 1, off: 10.6 },
  { z: 29.5, side: -1, off: 10.6 },
] as const;
/** How far the front of a building turns to the viewer. */
const TURNED = 24;
/** Ground made level for a building: flat this far from its middle, nearly as far as the largest one reaches, and sloping back into the hill by this far, where the next one's begins. */
const LEVELLED = { flat: 4.6, until: 8.8 } as const;

/** So many buildings find a plot besides the healer's. */
export const PLOTS = ROADSIDE.length;

/** Which of its places a camp that moves as it grows is in. */
export const siteOf = ({ site, hasCamp }: CampPlaceModel): number => (hasCamp ? Math.min(site, BY_THE_STREAM) : BEFORE_CAMP);

/** Lays the camp out along its road, its buildings in the order given, the healer's by the gathering place. `place`: where a camp that moves as it grows is by now; null for one that has always stood by the stream. */
export function layRoad(buildings: readonly RoadsideBuilding[], place: CampPlaceModel | null = null): RoadPlan {
  const road = smoothed(BENDS);
  const site = place ? siteOf(place) : BY_THE_STREAM;
  const gathers = { x: 0, z: CAMPSITES[site] ?? BEFORE_THE_GATE };
  const healer = buildings.find(({ heals }) => heals);
  const others = buildings.filter((building) => building !== healer);
  const healers = healer ? [{ id: healer.id, scale: healer.scale ?? 1, ...HEALER, z: gathers.z + HEALER.z }] : [];
  const roadside = others.map((building, index) => roadsidePlot(building, index, road));
  const heightAt = levelled(site, gathers, healers, roadside);
  const gate = { x: 0, z: GATE.z, turn: 0 };
  return {
    site,
    gathers,
    leaves: onRoad(road, Math.min(gathers.z + LEAVES_ABOVE, OUT_OF_THE_GATE)),
    levelFrom: site === BY_THE_STREAM ? STREAM.z - BRIDGE.long / 2 : gathers.z + (TERRACES[site]?.flat ?? 0),
    graveyard: graveyardOf(place),
    road,
    plots: [...healers, ...roadside],
    bridge: { x: 0, z: STREAM.z, turn: 0 },
    gate,
    throat: { x: gate.x, z: gate.z + GATE.throat },
    heightAt: (at) => heightAt(at) - STREAM.depth * inStream(at),
  };
}

/** Where the dead of a camp lie: by the gate of Hell until it has come down to the cemetery by the stream, where all lie who died since. */
function graveyardOf(place: CampPlaceModel | null): Graveyard {
  if (place && !place.hasCemetery) return FIRST_GRAVES;
  return place && place.leftAtGate > 0 ? afterwards(FIRST_GRAVES, place.leftAtGate, CEMETERY) : CEMETERY;
}

/** Ground made level: how high it is, and how much of that a place has, from 0 to 1. */
interface Layer {
  readonly height: number;
  shareAt(at: GroundPoint): number;
}

/** What a place has at least of the hill, so that there is always something to share. */
const SOME_HILL = 1e-6;

/** How high the hill is under these: where two meet, each counts for the more the more of it there is, so that what is all of one is level whatever lies beside it. */
const onTop = (layers: readonly Layer[]) => (at: GroundPoint): number => {
  let [height, shares] = [hillAt(at), 1];
  for (const layer of layers) {
    const share = layer.shareAt(at);
    const counts = share / Math.max(SOME_HILL, 1 - share);
    height += counts * layer.height;
    shares += counts;
  }
  return height / shares;
};

/** How high the hill is everywhere with the ground levelled for what stands on it: for the camp, for the buildings beside it, which lie as high, for each by the road, and for the graves by the gate. */
function levelled(site: number, gathers: GroundPoint, beside: readonly GroundPoint[], byTheRoad: readonly GroundPoint[]): (at: GroundPoint) => number {
  const terrace = TERRACES[site];
  const height = hillAt(gathers);
  const camp = terrace ? [{ height, shareAt: ({ x, z }: GroundPoint) => lessFrom(Math.hypot(x / terrace.wider, z - gathers.z), terrace) }] : [];
  const round = (middle: GroundPoint, high: number, reach: Parameters<typeof lessFrom>[1]): Layer => ({ height: high, shareAt: ({ x, z }) => lessFrom(Math.hypot(x - middle.x, z - middle.z), reach) });
  const buildings = [...camp, ...beside.map((plot) => round(plot, height, LEVELLED)), ...byTheRoad.map((plot) => round(plot, onTop(camp)(plot), LEVELLED))];
  return onTop([...buildings, round(FIRST_GRAVES_GROUND, onTop(buildings)(FIRST_GRAVES_GROUND), FIRST_GRAVES_GROUND)]);
}

/** All of it up to one distance, and less and less from there to another. */
const lessFrom = (distance: number, { flat, until }: { readonly flat: number; readonly until: number }): number => 1 - eased(shareOf(distance, flat, until));

/** How much of a place is in the yard of a building, from 0 to 1: ground made level, that whoever works there treads on all day. */
export const inYard = ({ plots }: Pick<RoadPlan, "plots">, { x, z }: GroundPoint): number => Math.max(0, ...plots.map((plot) => lessFrom(Math.hypot(x - plot.x, z - plot.z), LEVELLED)));

/** How far from the road's middle a place is, counting across the road. */
export function offRoad(road: readonly GroundPoint[], at: GroundPoint): number {
  return Math.abs(at.x - roadAcross(road, at.z));
}

/** The middle of the road so far up. */
export const onRoad = (road: readonly GroundPoint[], z: number): GroundPoint => ({ x: roadAcross(road, z), z });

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
  return -x - SIDES.from - wider * (1 - eased(shareOf(z, WIDENED.whole, WIDENED.gone)));
}

function roadsidePlot({ id, scale = 1 }: RoadsideBuilding, index: number, road: readonly GroundPoint[]): RoadPlot {
  const { z, side, off } = ROADSIDE[index % PLOTS] as (typeof ROADSIDE)[number];
  return { id, x: roadAcross(road, z) + side * off, z, turn: -side * TURNED, scale };
}

/** The hill's height before anything was levelled on it. */
function hillAt({ x, z }: GroundPoint): number {
  const up = shareOf(z, HILL.foot, HILL.top);
  const beyond = Math.max(0, pastFoot({ x, z }));
  const crags = 1 + SIDES.ragged * (Math.sin(z * 0.31 + x * 0.11) * 0.5 + Math.sin(z * 0.83 - x * 0.27 + 2) * 0.3 + Math.sin(z * 1.9 + x * 0.6) * 0.2);
  return HILL.height * up ** HILL.steepening + SIDES.rise * beyond ** 2 * crags;
}

function roadAcross(road: readonly GroundPoint[], z: number): number {
  const next = road.findIndex((point) => point.z >= z);
  const to = road[next === -1 ? road.length - 1 : next];
  const from = road[next <= 0 ? 0 : next - 1];
  if (!from || !to) return 0;
  const share = to.z === from.z ? 0 : shareOf(z, from.z, to.z);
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
