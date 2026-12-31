import { describe, expect, it } from "vitest";
import { LampLight } from "../../../../../src/presentation/battle/components/lampLight";
import { Vector3 } from "../../../../../src/presentation/space/vector3";
import { battleWith, settle } from "./battleBearers";

const lamp = (x: number, reach: number, colour = "#ffcc66") => ({ shines: { at: new Vector3(x, 1, 0), colour, reach } });
const somebody = (x: number) => ({ catchesLight: { at: new Vector3(x, 1, 0) } });

describe("the light of lamps on those near them", () => {
  it("falls on whoever is within its reach, from the side the lamp is on and in its colour, and on nobody else", () => {
    const battle = battleWith({ lamp: lamp(0, 5), near: somebody(-2), far: somebody(6) });
    new LampLight().follow(battle);
    expect(battle.givenTo("near", "lit")).toMatchObject({ colour: "#ffcc66", toward: { x: 1, y: 0, z: 0 } });
    expect(battle.givenTo("far", "lit")).toBeNull();
  });

  it("is weaker further off", () => {
    const battle = battleWith({ lamp: lamp(0, 5), near: somebody(1), further: somebody(4.5) });
    new LampLight().follow(battle);
    expect(battle.givenTo("further", "lit")!.strength).toBeLessThan(battle.givenTo("near", "lit")!.strength);
  });

  it("is that of the lamp which is the strongest where they are, not of the nearest", () => {
    const battle = battleWith({ candle: lamp(0, 2, "#ffffff"), bonfire: lamp(6, 12, "#ff0000"), somebody: somebody(1.8) });
    new LampLight().follow(battle);
    expect(battle.givenTo("somebody", "lit")?.colour).toBe("#ff0000");
  });

  it("is gone once they have walked out of it", () => {
    const [light, battle] = [new LampLight(), battleWith({ lamp: lamp(0, 5), somebody: somebody(1) })];
    light.follow(battle);
    settle(battle, { lamp: lamp(0, 5), somebody: somebody(9) });
    light.follow(battle);
    expect(battle.bearing("lit")).toEqual([]);
  });
});
