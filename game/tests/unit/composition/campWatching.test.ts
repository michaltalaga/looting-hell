import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NullEngine, Scene, Vector3 } from "@babylonjs/core";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { campLooks } from "../../../src/composition/campLooks";
import { homeForWarband } from "../../../src/domain/model/home";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { CampStage } from "../../../src/presentation/camp/babylon/campStage";
import type { PicturePart } from "../../../src/presentation/camp/babylon/roadCamera";
import { layRoad } from "../../../src/presentation/camp/road/roadPlan";
import { Whereabouts } from "../../../src/presentation/camp/road/whereabouts";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { building } from "../presentation/camp/campFixtures";

const PUBLIC = join(import.meta.dirname, "../../../public");
/** Windows, and the part of each that the building's card, and the gold and the menu over it, leave free. */
const WINDOWS: readonly { readonly name: string; readonly aspect: number; readonly free: PicturePart }[] = [
  { name: "a laptop", aspect: 1366 / 633, free: { right: -0.3, up: -0.1, wide: 0.7, high: 0.9 } },
  { name: "a large screen", aspect: 16 / 9, free: { right: -0.2, up: -0.06, wide: 0.8, high: 0.94 } },
  { name: "a phone", aspect: 390 / 844, free: { right: 0, up: 0.6, wide: 1, high: 0.4 } },
];
const FRAME = 0.1;
/** Frames enough to walk up to any building, and for any to go up and the viewer to go back. */
const [WALK, WHILE] = [40, 160];

let engine: NullEngine;
let scene: Scene;
let library: ModelLibrary;

beforeAll(() => {
  engine = new NullEngine();
  scene = new Scene(engine);
  library = new ModelLibrary(scene, (url) => Promise.resolve(new Uint8Array(readFileSync(join(PUBLIC, url)))));
});
afterAll(() => {
  scene.dispose();
  engine.dispose();
});

describe("watching a building go up or come down", () => {
  const camps = LOOTING_HELL.warbandTypes.flatMap(({ id }) => WINDOWS.map((window) => ({ id, name: window.name, window })));

  it.each(camps)("shows all of it on $name in $id's camp, at every level, from before the first piece moves", { timeout: 60_000 }, async ({ id, window: { aspect, free } }) => {
    const look = campLooks().lookFor(id);
    const { improvements } = homeForWarband(LOOTING_HELL.home, id);
    const plan = layRoad(improvements.map((improvement) => ({ id: improvement.id, heals: Boolean(look.lifeAt(improvement.id).beds) })));
    /** Whether the viewer was there each time something moved. */
    let wasThere: boolean[] = [];
    const drawing = { spotlight: () => undefined, ring: () => undefined, stand: () => undefined, still: () => undefined, update: () => undefined, strike: () => undefined, stir: () => wasThere.push(stage.camera.isThere) };
    const stage = new CampStage(scene, plan, look, library, () => drawing as never, new Whereabouts(), { changed: () => undefined, rested: () => undefined, hear: () => undefined, clear: () => free, still: () => false });
    const levels = new Map(improvements.map((improvement) => [improvement.id, 0]));
    const turnTo = async (buildingId: string, level: number) => {
      levels.set(buildingId, level);
      stage.build([...levels].map(([each, at]) => building(each, at)));
      await vi.waitFor(() => expect(stage.loading).toBe(false), 20_000);
    };
    const pass = (frames: number) => {
      for (let frame = 0; frame < frames; frame++) stage.update(FRAME, aspect, true);
    };
    const cutOff: string[] = [];
    await turnTo("", 0);
    pass(1);
    for (const { id: buildingId, levels: { length: most } } of improvements)
      for (const level of [...Array.from({ length: most }, (_, index) => index + 1), ...Array.from({ length: most }, (_, index) => most - 1 - index)]) {
        wasThere = [];
        await turnTo(buildingId, level);
        pass(1);
        const corners = stage.sites.cornersOf(buildingId);
        pass(WALK);
        const toPicture = stage.camera.camera.getViewMatrix(true).multiply(stage.camera.camera.getProjectionMatrix(true));
        const spots = corners.map((corner) => Vector3.TransformCoordinates(corner, toPicture));
        const [rights, ups] = [spots.map(({ x }) => x * (engine.getAspectRatio(stage.camera.camera) / aspect)), spots.map(({ y }) => y)];
        const reach = [Math.min(...rights) - (free.right - free.wide), free.right + free.wide - Math.max(...rights), Math.min(...ups) - (free.up - free.high), free.up + free.high - Math.max(...ups)];
        if (reach.some((share) => share < 0)) cutOff.push(`${buildingId}, to level ${level}: ${reach.map((share) => share.toFixed(2)).join(" ")}`);
        // The first time is what goes up being hidden, and what comes down being taken apart, before anything moves.
        expect(wasThere.length, buildingId).toBeGreaterThan(1);
        expect(wasThere.slice(1).every(Boolean), `${buildingId}, to level ${level}`).toBe(true);
        pass(WHILE);
        expect(stage.sites.busy).toBe(false);
      }
    expect(cutOff).toEqual([]);
  });
});
