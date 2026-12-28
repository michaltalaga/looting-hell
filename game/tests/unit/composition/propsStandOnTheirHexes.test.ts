import { Ray, Vector3 } from "@babylonjs/core";
import { afterAll, describe, expect, it } from "vitest";
import { floorsOf, obstaclesOf, stairsOf } from "../../../src/domain/battle/board";
import type { Obstacle } from "../../../src/domain/battle/board";
import { covers, seenFrom, spotOf } from "../../../src/domain/battle/footprint";
import type { Point } from "../../../src/domain/battle/point";
import type { Level } from "../../../src/domain/battle/storeys";
import { floorHeight, heightOn, isStairwell, levelOf } from "../../../src/domain/battle/storeys";
import type { PropDefinition } from "../../../src/domain/model/battlefield";
import { grimId, isGrimId } from "../../../src/presentation/battle/grimScenery";
import { HEX_SIZE, HexLattice } from "../../../src/rules/battle/hexLattice";
import { HexSeating } from "../../../src/rules/battle/hexSeating";
import { BATTLEFIELD } from "../../../src/themes/lootingHell/battlefield";
import { sceneOfModels } from "../support/sceneOfModels";
import type { Stood } from "../support/stoodGround";
import { CELL, floorIn, stoodBy } from "../support/stoodGround";

/** The room a fighter takes in the middle of a hex, as far out as this in metres. */
const FIGHTER = 0.4;
/** How much of that room a model must fill where nobody may stand, and may at most where somebody may. */
const FILLS = 0.05;
const GRAZES = 0.3;
/** How far to either side of a doorway's middle there must be nothing, in metres: to the middles of the two hexes it joins. */
const STEP_THROUGH = (Math.sqrt(3) * HEX_SIZE) / 2;
/** What closes a hex though nothing of it is there, for a reason: a fighter would stand between a giant's ribs, in lava, which lies lower than a slab, between the two ends of a broken bridge, or at a corner of the square round a round head. */
const PARTLY_EMPTY: ReadonlySet<string> = new Set(["ribcage", "lava-pool", "broken-bridge", "hellmouth"]);
/** Higher than any model, in metres. */
const ABOVE_ALL = 20;
/** How far a step of a flight may lie off its even slope, in metres. */
const STEP = 0.25;
/** What shows its front to the player is turned one way alone. */
const TO_THE_PLAYER = [180];

const { library } = sceneOfModels(afterAll);

const lattice = new HexLattice({ width: 30, depth: 30 });
const seating = new HexSeating(lattice);
const MIDDLE = seating.middleNear({ x: 15, z: 15 });

/** Where a prop turned like this stands when it is seated right in the middle of the board, and the hexes it closes there on one storey. */
function seated(prop: PropDefinition, turn: number, level: Level = 0): { readonly at: Point; readonly closed: ReadonlySet<string> } {
  const inTheMiddle = obstaclesOf(prop, MIDDLE, turn, 0);
  const seatOf = (): Point => {
    if (prop.house) return seating.seatsJoining({ at: MIDDLE, turn, ...prop.size }, openingsIn(inTheMiddle).map(({ footprint }) => footprint))[0]!.at;
    const { footing } = inTheMiddle[0]!;
    const seat = seating.seats(footing!)[0]!;
    return { x: MIDDLE.x + seat.at.x - footing!.at.x, z: MIDDLE.z + seat.at.z - footing!.at.z };
  };
  const at = seatOf();
  return { at, closed: new Set(obstaclesOf(prop, at, turn, 0).flatMap(({ footing }) => (footing && levelOf(footing.at) === level ? lattice.under(footing) : [])).map(({ q, r }) => `${q} ${r}`)) };
}

const openingsIn = (obstacles: readonly Obstacle[]) => obstacles.filter(({ wall }) => wall && wall.kind !== "wall");

/** Spots spread evenly over the room of a fighter in the middle of a hex. */
const ROOM = Array.from({ length: 81 }, (_, index) => ({ x: ((index % 9) - 4) * 0.1, z: (Math.floor(index / 9) - 4) * 0.1 })).filter(({ x, z }) => Math.hypot(x, z) <= FIGHTER);

/** Hexes a prop closes though nothing of it is there, and hexes it leaves open though a fighter there would stand in it, each with how much of that room it fills. */
function wrongs(prop: PropDefinition, stood: Stood, turn: number, level: Level = 0): readonly string[] {
  const { at, closed } = seated(prop, turn, level);
  const stairs = prop.house ? stairsOf(prop.house, { at, turn }) : [];
  const floor = prop.house && floorsOf(prop.house, { at, turn }).find((one) => levelOf(one.at) === level);
  const middle = lattice.axialAt(at);
  const near = [-3, -2, -1, 0, 1, 2, 3];
  return near.flatMap((dq) => near.map((dr) => ({ q: middle.q + dq, r: middle.r + dr }))).flatMap((hex) => {
    const centre = lattice.centreOf(hex);
    // Another storey has no hexes but those of its floor.
    if (level !== 0 && !(floor && covers(floor, centre))) return [];
    const filling = ROOM.filter(({ x, z }) => stood.has(seenFrom({ at, turn }, { x: centre.x + x, z: centre.z + z }))).length / ROOM.length;
    const own = seenFrom({ at, turn }, centre);
    const where = `the hex ${own.x.toFixed(1)} m along x and ${own.z.toFixed(1)} m along z from its middle, turned ${turn}, is ${Math.round(filling * 100)}% filled`;
    // Where stairs come up there is a hole, not a thing.
    if (closed.has(`${hex.q} ${hex.r}`)) return !isStairwell({ stairs }, level, centre) && filling < FILLS ? [`closed, but ${where}`] : [];
    return filling > GRAZES ? [`open, but ${where}`] : [];
  });
}

describe("what blocks fighters", () => {
  const blocking = BATTLEFIELD.props.filter(({ id, blocksMovement, house }) => blocksMovement && !isGrimId(id) && !house?.outline);
  const modelled = blocking.flatMap((prop) => [prop, ...BATTLEFIELD.props.filter(({ id }) => id === grimId(prop.id))].map(({ id }) => [id, prop] as const));

  it.each(modelled)("closes the hexes its model stands on, and those alone (else give the prop a `footing`): %s", async (id, prop) => {
    const stood = await stoodBy(library, { ...prop, id });
    const found = (prop.hasFront ? TO_THE_PLAYER : seating.turns).flatMap((turn) => wrongs(prop, stood, turn));
    expect(PARTLY_EMPTY.has(prop.id) ? found.filter((wrong) => wrong.startsWith("open")) : found).toEqual([]);
  });
});

/** How high a model goes at a spot of it, in metres, seen from above. */
async function topAt(id: string, { x, z }: Point): Promise<number> {
  const { meshes } = await library.get(`models/props/${id}.glb`);
  const down = new Ray(new Vector3(x, ABOVE_ALL, z), Vector3.Down(), ABOVE_ALL * 2);
  return Math.max(...meshes.flatMap((mesh) => {
    mesh.computeWorldMatrix(true);
    const { hit, distance } = down.intersectsMesh(mesh);
    return hit ? [ABOVE_ALL - distance] : [];
  }));
}

describe("a house fighters go into", () => {
  // One of another shape than a rectangle fits no hexes (`housesOffTheHexes.test.ts`).
  const houses = BATTLEFIELD.props.filter(({ house }) => house && !house.outline);
  const storeys = houses.flatMap((prop) => (prop.house!.storeys ?? []).map((storey) => [storey.prop, storey.level, prop] as const));

  it.each(storeys)("closes the hexes that the model of each other storey stands on, and those alone: %s", async (id, level, prop) => {
    const stood = await stoodBy(library, { ...prop, id }, level);
    expect(seating.turns.flatMap((turn) => wrongs(prop, stood, turn, level))).toEqual([]);
  });

  it.each(houses.map((prop) => [prop.id, prop] as const))("has stairs in its models that rise where they do for the rules: %s", async (_, prop) => {
    for (const flight of stairsOf(prop.house!, { at: { x: 0, z: 0 }, turn: 0 })) {
      const level = levelOf(flight.at);
      const id = prop.house!.storeys?.find((storey) => storey.level === level)?.prop ?? prop.id;
      for (const along of [-0.4, -0.2, 0, 0.2, 0.4]) {
        const spot = spotOf(flight, 0, along * flight.depth);
        expect(Math.abs(await topAt(id, spot) - (heightOn(flight, spot) - floorHeight(level) + floorIn(level))), `${id}, ${along}`).toBeLessThan(STEP);
      }
    }
  });

  it.each(houses.map((prop) => [prop.id, prop] as const))("has each door and window in the middle of the side that two hexes share, whichever way it is turned, with room on both sides of its doors: %s", (_, prop) => {
    for (const turn of seating.turns) {
      const { at, closed } = seated(prop, turn);
      const openings = openingsIn(obstaclesOf(prop, at, turn, 0));
      expect(openings.some(({ wall }) => wall!.kind === "door")).toBe(true);
      for (const { footprint, wall } of openings) {
        expect(lattice.joinsAt(footprint)).toBe(true);
        const sides = [1, -1].map((way) => lattice.axialAt(spotOf(footprint, 0, way * (HEX_SIZE / 2))));
        if (wall!.kind === "door") expect(sides.some(({ q, r }) => closed.has(`${q} ${r}`))).toBe(false);
      }
    }
  });

  it.each(houses.map((prop) => [prop.id, prop] as const))("has nothing standing in its doorways, nor right before or behind them: %s", async (_, prop) => {
    const stood = await stoodBy(library, prop);
    const doorways = obstaclesOf(prop, { x: 0, z: 0 }, 0, 0).filter(({ wall }) => wall?.kind === "door");
    const found = doorways.flatMap(({ footprint }) => {
      // The door's posts stand at its very edges.
      const half = footprint.width / 2 - CELL;
      return evenly(half).flatMap((across) => evenly(STEP_THROUGH).filter((through) => stood.has(spotOf(footprint, across, through))).map((through) => `${across.toFixed(2)} m aside and ${through.toFixed(2)} m out of the middle of the door at ${footprint.at.x.toFixed(1)}, ${footprint.at.z.toFixed(1)}`));
    });
    expect(found).toEqual([]);
  });
});

/** Places from this far on one side of a middle to as far on the other, near enough to each other to miss nothing. */
function evenly(reach: number): readonly number[] {
  const steps = Math.ceil((2 * reach) / (CELL / 2));
  return Array.from({ length: steps + 1 }, (_, step) => (step / steps) * 2 * reach - reach);
}
