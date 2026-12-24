import { describe, expect, it } from "vitest";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { MISSION_PICTURES } from "../../../src/themes/lootingHell/missionPictures";

describe("the missions' woodcuts", () => {
  it("has one for every mission, and none for a mission that is gone", () => {
    expect([...MISSION_PICTURES.keys()].sort()).toEqual(LOOTING_HELL.missions.map(({ id }) => id).sort());
  });
});
