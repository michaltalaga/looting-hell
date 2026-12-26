import { expect, it } from "vitest";
import { roundRoom } from "../../../../src/presentation/battle/room/room";
import { ThingRooms } from "../../../../src/presentation/camp/babylon/thingRooms";

it("measures what stands in the camp one thing at a time, and what is put there later when it comes", () => {
  const measured = new Set<string>();
  const roomOf = (name: string) => {
    measured.add(name);
    return roundRoom(name.length, 1);
  };
  let names = ["cart", "gate"];
  const rooms = new ThingRooms({ isMeasured: (name) => measured.has(name), roomOf }, () => names);
  expect(rooms.measuresOne()).toBe(true);
  expect(measured.size).toBe(1);
  expect(rooms.measuresOne()).toBe(true);
  expect(rooms.measuresOne()).toBe(false);
  expect(rooms.all).toEqual([roomOf("cart"), roomOf("gate")]);
  names = ["gate", "forge"];
  expect(rooms.measuresOne()).toBe(true);
  expect(measured).toContain("forge");
  expect(rooms.all).toHaveLength(2);
});
