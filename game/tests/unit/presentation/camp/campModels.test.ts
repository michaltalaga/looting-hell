import { NullEngine, Scene } from "@babylonjs/core";
import { expect, it } from "vitest";
import { ModelLibrary } from "../../../../src/presentation/battle/babylon/modelLibrary";
import { between, roomAt, roundRoom } from "../../../../src/presentation/battle/room/room";
import type { Room } from "../../../../src/presentation/battle/room/room";
import { CampModels } from "../../../../src/presentation/camp/babylon/campModels";
import { tinyJoined } from "../../admin/stage/tinyModels";

it("measure the room of many things of one model wherever one of them stands, as if each were there alone", async () => {
  const scene = new Scene(new NullEngine());
  const models = new CampModels(scene, new ModelLibrary(scene, () => Promise.resolve(tinyJoined(["plank", "post"]))), { still: () => undefined }, () => undefined, () => 0);
  const places = [{ x: -20, z: 4, turn: 0, height: 0 }, { x: -26, z: -3, turn: 90, height: 0 }];
  models.placeAll("fence", { model: "/fence.glb", at: places });
  for (const [index, at] of places.entries()) models.place(`length ${index}`, { ...at, model: "/fence.glb" });
  await expect.poll(() => models.loading).toBe(false);
  const [fence, ...alone] = ["fence", ...places.map((_, index) => `length ${index}`)].map((name) => models.roomOf(name, 0.5)) as [Room, ...Room[]];
  expect(fence.length).toBeGreaterThan(0);
  // Somebody going all round the two is as far from the many as from the nearest of them alone.
  for (let x = -30; x <= -14; x += 2) {
    for (let z = -8; z <= 8; z += 2) {
      const somebody = roomAt(roundRoom(0.3, 1), { x, z, heading: 0 });
      expect(between(somebody, fence)).toBeCloseTo(Math.min(...alone.map((length) => between(somebody, length))), 5);
    }
  }
  scene.getEngine().dispose();
});

it("measure the room of a thing over a floor of its own, such as a loft's, apart from that over the ground", async () => {
  const scene = new Scene(new NullEngine());
  const models = new CampModels(scene, new ModelLibrary(scene, () => Promise.resolve(tinyJoined(["post"]))), { still: () => undefined }, () => undefined, () => 0);
  models.place("tower", { x: 0, z: 0, turn: 0, height: 0, model: "/tower.glb" });
  await expect.poll(() => models.loading).toBe(false);
  const top = models.topOf("tower")!;
  const highest = (floor?: number) => Math.max(0, ...models.roomOf("tower", 0.5, floor).map(({ band }) => band));
  const fromTheGround = highest();
  expect(fromTheGround).toBeGreaterThan(0);
  expect(highest(top / 2)).toBeLessThan(fromTheGround);
  expect(models.roomOf("tower", 0.5, top)).toEqual([]);
  expect(highest()).toBe(fromTheGround);
  scene.getEngine().dispose();
});

it("are drawn only where they are shown, though they stand there ready", async () => {
  const scene = new Scene(new NullEngine());
  let changes = 0;
  const models = new CampModels(scene, new ModelLibrary(scene, () => Promise.resolve(tinyJoined(["plank"]))), { still: () => undefined }, () => (changes += 1), () => 0);
  for (const name of ["cross", "stone"]) models.place(name, { model: "/marker.glb", x: 0, z: 0, turn: 0, height: 0 });
  await expect.poll(() => models.loading).toBe(false);
  const all = models.drawn.length;
  const before = changes;
  models.show("cross", false);
  models.show("cross", false);
  expect([models.isShown("cross"), models.isShown("stone"), models.isShown("nothing")]).toEqual([false, true, false]);
  expect(models.drawn).toHaveLength(all / 2);
  expect(changes).toBe(before + 1);
  models.show("cross", true);
  expect(models.isShown("cross")).toBe(true);
  expect(models.drawn).toHaveLength(all);
  scene.getEngine().dispose();
});

it("make a thing that is to fill a room as large as goes in there, however large it was made and whichever way it is turned", async () => {
  const scene = new Scene(new NullEngine());
  const models = new CampModels(scene, new ModelLibrary(scene, () => Promise.resolve(tinyJoined(["plank", "post"]))), { still: () => undefined }, () => undefined, () => 0);
  const spot = { x: 3, z: -2, height: 1, model: "/relic.glb" };
  models.place("narrow", { ...spot, turn: 180, fits: { wide: 0.5, tall: 9, deep: 9 } });
  models.place("narrow, turned", { ...spot, turn: 90, fits: { wide: 0.5, tall: 9, deep: 9 } });
  models.place("low", { ...spot, turn: 180, fits: { wide: 9, tall: 0.5, deep: 9 } });
  await expect.poll(() => models.loading).toBe(false);
  const sizeOf = (name: string) => {
    const { min, max } = models.boundsOf(name)!;
    return max.subtract(min);
  };
  expect(sizeOf("narrow").x).toBeCloseTo(0.5, 5);
  expect(sizeOf("narrow, turned").z).toBeCloseTo(0.5, 5);
  expect(sizeOf("low").y).toBeCloseTo(0.5, 5);
  scene.getEngine().dispose();
});
