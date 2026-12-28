import { NullEngine, Scene } from "@babylonjs/core";
import { expect, it } from "vitest";
import { roundRoom } from "../../../../src/presentation/battle/room/room";
import { CampModels } from "../../../../src/presentation/camp/stage/campModels";
import { ThingRooms } from "../../../../src/presentation/camp/stage/thingRooms";
import { tinyBuilding } from "../../admin/stage/tinyModels";
import { bareThings } from "../../support/thingsThere";

it("measures what stands in the camp one thing at a time, and what is put there later when it comes", () => {
  const measured = new Set<string>();
  const roomOf = (name: string) => {
    measured.add(name);
    return roundRoom(name.length, 1);
  };
  let names = ["cart", "gate"];
  const rooms = new ThingRooms({ isMeasured: (name) => measured.has(name), roomOf }, () => names);
  expect(rooms.measureNext()).toEqual(roomOf("cart"));
  expect(measured.size).toBe(1);
  expect(rooms.measureNext()).toEqual(roomOf("gate"));
  expect(rooms.measureNext()).toBeNull();
  expect(rooms.all).toEqual([roomOf("cart"), roomOf("gate")]);
  names = ["gate", "forge"];
  expect(rooms.measureNext()).toEqual(roomOf("forge"));
  expect(rooms.all).toHaveLength(2);
});

it("measures something far larger than people only where they come near it, and nothing over their heads", async () => {
  const scene = new Scene(new NullEngine());
  const models = new CampModels(bareThings(scene, () => Promise.resolve(tinyBuilding([{ way: "set", turn: 0 }]))), () => undefined, () => 0);
  const gate = { x: 0, z: 0, turn: 0, model: "/gate.glb", height: 0 };
  const road = (x: number) => ({ from: { x, z: -5 }, to: { x, z: 5 }, clear: 3 });
  models.place("everywhere", gate);
  models.place("by the road", { ...gate, passed: road(2) });
  models.place("far from it", { ...gate, passed: road(9) });
  models.place("overhead", { ...gate, height: 6 });
  await expect.poll(() => models.loading).toBe(false);
  const whole = models.roomOf("everywhere");
  expect(whole.length).toBeGreaterThan(0);
  expect(models.roomOf("by the road")).toEqual(whole);
  expect(models.roomOf("far from it")).toEqual([]);
  expect(models.roomOf("overhead")).toEqual([]);
  scene.getEngine().dispose();
});
