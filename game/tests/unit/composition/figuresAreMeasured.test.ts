import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NullEngine, Scene, Vector3 } from "@babylonjs/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { campLooks } from "../../../src/composition/campLooks";
import { bakeBody } from "../../../src/presentation/battle/babylon/bakedBody";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { heldAt } from "../../../src/presentation/battle/babylon/standing";
import { BAND, between, reachOf } from "../../../src/presentation/battle/room/room";
import type { Room } from "../../../src/presentation/battle/room/room";
import { figureRoom } from "../../../src/presentation/camp/babylon/figureRoom";
import type { Measurable } from "../../../src/presentation/camp/babylon/figureRoom";
import { bedRoom } from "../../../src/presentation/camp/onFoot/inTheWay";
import { STANDS, TURNS } from "../../../src/presentation/camp/onFoot/rooms";
import { atOnce } from "../support/atOnce";
import { skinOf } from "../support/bakedSkin";
import { surfaceOf } from "../support/solids";

const PUBLIC = join(import.meta.dirname, "../../../public");
/** A point of the skin may stand out of the measured room by so much, in metres: not every point is looked at. */
const MISSED = 0.02;
/** Nobody is measured much larger than they are, in metres. */
const TOO_MUCH = 0.1;
/** A bed is square and its room has round ends, so its corners may stand out of that by so much, in metres. */
const CORNERS = 0.07;
const FIGURES = [["landsknechts", "halberdier"], ["mad-megs-mob", "brute"], ["mad-megs-mob", "hag"]] as const;

let engine: NullEngine;
let scene: Scene;
let models: ModelLibrary;

beforeAll(() => {
  engine = new NullEngine();
  scene = new Scene(engine);
  models = new ModelLibrary(scene, (url) => Promise.resolve(new Uint8Array(readFileSync(join(PUBLIC, url)))));
});
afterAll(() => {
  scene.dispose();
  engine.dispose();
});

async function bare(band: string, recruitId: string): Promise<Measurable & { readonly skinStanding: () => readonly Vector3[] }> {
  const figure = campLooks().lookFor(band).figureOf({ recruitId })!;
  const body = atOnce(bakeBody(figure.body, await models.get(figure.body), scene, new Set(["idle", "walk"]), { spare: 0 }));
  const moveOf = (clip: string) => {
    const rows = body.clips.get(clip);
    return rows ? { body, rows } : null;
  };
  const row = heldAt([body.clips.get("idle")!], 0);
  return { show: figure.show, holds: [], moveOf, skinStanding: () => skinOf(body, figure.show).map(({ at }) => at(row)) };
}

const spot = ({ x, y, z }: Vector3): Room => [{ band: Math.max(0, Math.floor(y / BAND)), from: { x, z }, to: { x, z }, reach: 0 }];

describe("the room a fighter takes", () => {
  it.each(FIGURES)("holds all of their skin and clothes, and little more: %s, %s", async (band, recruitId) => {
    const figure = await bare(band, recruitId);
    const room = figureRoom(figure, [{ ...STANDS[0]!, at: 0 }])!;
    const skin = figure.skinStanding();
    expect(Math.max(...skin.filter((_, index) => index % 5 === 0).map((point) => between(room, spot(point))))).toBeLessThan(MISSED);
    expect(reachOf(room)).toBeLessThan(skin.reduce((most, { x, z }) => Math.max(most, Math.hypot(x, z)), 0) + TOO_MUCH);
  });

  it("is larger as they walk, and has what they hold in it, but for one who turns with it over a lower thing, or lays hands on somebody", async () => {
    const figure = await bare("landsknechts", "halberdier");
    const { bone } = campLooks().lookFor("landsknechts").figureOf({ recruitId: "halberdier" })!.held[0]!;
    const withPole: Measurable = { ...figure, holds: [{ isHeldIn: ({ holds }) => holds, bone, corners: [Vector3.Zero(), new Vector3(1.5, 0, 0), new Vector3(0, 1.5, 0), new Vector3(0, 0, 1.5)] }] };
    const standing = figureRoom(figure, STANDS)!;
    expect(reachOf(figureRoom(figure, TURNS)!)).toBeGreaterThan(reachOf(standing));
    expect(reachOf(figureRoom(withPole, STANDS)!)).toBeGreaterThan(reachOf(standing) + 0.2);
    expect(figureRoom(withPole, STANDS.map((pose) => ({ ...pose, holds: false })))).toEqual(standing);
    expect(reachOf(figureRoom(withPole, STANDS, "hands")!)).toBeLessThanOrEqual(reachOf(standing));
  });

  it("isn't known until their moves are there", async () => {
    const figure = await bare("mad-megs-mob", "hag");
    expect(figureRoom({ ...figure, moveOf: () => null }, STANDS)).toBeNull();
  });
});

describe("the room a bed takes", () => {
  it("holds all of its model, and little more", async () => {
    const { meshes } = await models.get(campLooks().lookFor("mad-megs-mob").models.bed);
    const surface = surfaceOf(meshes.filter((mesh) => mesh.getTotalVertices() > 0));
    const points = Array.from({ length: surface.length / 3 }, (_, index) => Vector3.FromArray(surface, index * 3));
    const room = bedRoom({ x: 0, z: 0, turn: 0 });
    expect(Math.max(...points.map((point) => between(room, spot(point))))).toBeLessThan(CORNERS);
    expect(reachOf(room)).toBeLessThan(Math.max(...points.map(({ x, z }) => Math.hypot(x, z))) + TOO_MUCH);
  });
});
