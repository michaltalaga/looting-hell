import type { VertexData } from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import { roadway, wholeGround } from "../../../../src/presentation/camp/babylon/groundSheets";
import type { GroundPoint } from "../../../../src/presentation/camp/road/ground";
import { cobbledAt, OVER } from "../../../../src/presentation/camp/road/roadLand";
import type { RoadPlan } from "../../../../src/presentation/camp/road/roadPlan";
import { deckAt, layRoad } from "../../../../src/presentation/camp/road/roadPlan";
import { gateGround } from "../../../../src/presentation/gate/gateGround";

/** How closely the road is looked at, along it and across it, in metres. */
const LOOKED_AT = 0.25;
/** The road must lie at least so far over the ground, in metres, or the two show through each other. */
const OVER_IT = 0.03;
/** Cobbles worn away further than this don't show, from 0 to 1. */
const WORN_AWAY = 0.2;
/** How far to each side of the valley's middle the winding road is looked for, in metres. */
const TO_THE_SIDE = 5;
/** Rounding, as a share of a triangle. */
const HAIR = 1e-6;

const BUILDINGS = ["smithy", "healer", "shrine", "tower", "stall", "tavern"].map((id) => ({ id, heals: id === "healer" }));

type Point = readonly [x: number, y: number, z: number];

/** How high a sheet is at a place as it is drawn; null where it isn't. */
function drawnHeight({ positions, indices }: VertexData): (at: GroundPoint) => number | null {
  const point = (corner: number) => [0, 1, 2].map((axis) => positions![corner * 3 + axis]) as unknown as Point;
  const rows = new Map<number, (readonly [Point, Point, Point])[]>();
  for (let first = 0; first < indices!.length; first += 3) {
    const face = [point(indices![first]!), point(indices![first + 1]!), point(indices![first + 2]!)] as const;
    const along = face.map(([, , z]) => z);
    for (let row = Math.floor(Math.min(...along)); row <= Math.floor(Math.max(...along)); row += 1) rows.set(row, [...(rows.get(row) ?? []), face]);
  }
  return ({ x, z }) => {
    for (const [a, b, c] of rows.get(Math.floor(z)) ?? []) {
      const whole = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
      const ofA = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / whole;
      const ofB = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / whole;
      if (Math.min(ofA, ofB, 1 - ofA - ofB) >= -HAIR) return ofA * a[1] + ofB * b[1] + (1 - ofA - ofB) * c[1];
    }
    return null;
  };
}

/** Every place on the ground where the road's cobbles show, from the viewer to the glow of Hell. */
function cobbledPlaces(plan: RoadPlan): readonly GroundPoint[] {
  const start = -30;
  const places = Array.from({ length: Math.floor((plan.throat.z - start) / LOOKED_AT) }, (_, along) => Array.from({ length: (2 * TO_THE_SIDE) / LOOKED_AT + 1 }, (__, across) => ({ x: across * LOOKED_AT - TO_THE_SIDE, z: start + along * LOOKED_AT }))).flat();
  return places.filter((at) => cobbledAt(plan, at) > WORN_AWAY);
}

describe.each([["in an empty camp", layRoad([])], ["in a camp full of buildings", layRoad(BUILDINGS)], ["before the gate of Hell", gateGround()]])("the road %s", (_where, plan) => {
  const ground = drawnHeight(wholeGround(plan, OVER.mud, () => [0, 0, 0, 0]));
  const road = drawnHeight(roadway(plan, OVER.road, () => [0, 0, 0, 0]));

  it("is unbroken: it lies over the ground, as both are drawn, wherever there are cobbles", () => {
    const sunk = cobbledPlaces(plan).filter((at) => (road(at) ?? Number.NEGATIVE_INFINITY) < (ground(at) as number) + OVER_IT);
    expect(sunk).toEqual([]);
  });

  it("has cobbles all the way along its middle but for the bridge", () => {
    const bare = plan.road.filter((at) => at.z > -30 && at.z < plan.throat.z && cobbledAt(plan, at) === 0 && deckAt(plan, at) === null);
    expect(bare).toEqual([]);
  });
});
