import { describe, expect, it } from "vitest";
import { distanceTo } from "../../../../src/presentation/battle/room/lines";
import { arrangeBand } from "../../../../src/presentation/camp/road/arrangeBand";
import type { CampFighter, LivelyPlace } from "../../../../src/presentation/camp/road/arrangeBand";
import { arrangeVillagers, villagersOf } from "../../../../src/presentation/camp/road/arrangeVillagers";
import { CEMETERY_GATE, hasOwnGrave, layCemetery } from "../../../../src/presentation/camp/road/cemetery";
import { layRoad } from "../../../../src/presentation/camp/road/roadPlan";
import { LOOK, YARD } from "./campFixtures";

const plan = layRoad([{ id: "smithy", heals: false }, { id: "healer", heals: true }]);
const standing = (...levels: readonly (readonly [id: string, level: number])[]): readonly LivelyPlace[] => levels.map(([id, level]) => ({ plot: plan.plots.find((plot) => plot.id === id)!, level, life: LOOK.lifeAt(id) }));
const ALWAYS = ["porter", "priest", "undertaker"];

/** Who of the villagers is where, with these buildings, this many wounded and this many dead. */
function about(buildings: readonly LivelyPlace[], { hurt = 0, dead = 0 } = {}) {
  const band = Array.from({ length: hurt }, (_, index): CampFighter => ({ id: `f${index}`, recruitId: "rioter", leads: false, recovering: true, owed: false }));
  const { bedside, beds } = arrangeBand(band, YARD, buildings);
  const cemetery = layCemetery(dead);
  const villagers = arrangeVillagers(LOOK, { buildings, cemetery, bedside });
  return { ids: villagers.map(({ id }) => id).sort(), at: (id: string) => villagers.find((villager) => villager.id === id)!, beds, cemetery };
}

describe("the villagers about the camp", () => {
  it("are there whatever was built and whoever is in the band, and more of them with every building that has a keeper", () => {
    expect(about([]).ids).toEqual(ALWAYS);
    expect(about(standing(["smithy", 1])).ids).toEqual([...ALWAYS, "smith"].sort());
    expect(about(standing(["smithy", 0], ["healer", 1])).ids).toEqual([...ALWAYS, "bonesetter"].sort());
    expect(about([]).at("porter")).toMatchObject({ x: 6, z: -2, turn: 10, doing: "fold-arms" });
  });

  it("have another place where their building has grown", () => {
    const [low, high] = [about(standing(["smithy", 1])), about(standing(["smithy", 2]))];
    expect(high.ids).toEqual(low.ids);
    expect(high.at("smith").z).toBeLessThan(low.at("smith").z);
  });

  it("tend the wounded in the tent, one of the band doing it only without a healer", () => {
    const tent = standing(["healer", 1]);
    expect(about(tent).at("bonesetter").doing).toBe("stand");
    const { at, beds } = about(tent, { hurt: 2 });
    expect(at("bonesetter").doing).toBe("tend");
    expect(Math.min(...beds.map(({ x, z }) => Math.hypot(at("bonesetter").x - x, at("bonesetter").z - z)))).toBeLessThan(1.2);
    const band = ["hurt", "friend"].map((id): CampFighter => ({ id, recruitId: "rioter", leads: false, recovering: id === "hurt", owed: false }));
    const doingOfFriend = (buildings: readonly LivelyPlace[]) => arrangeBand(band, YARD, buildings).fighters.find(({ id }) => id === "friend")?.doing;
    expect(doingOfFriend([])).toBe("tend");
    expect(doingOfFriend(tent)).not.toBe("tend");
  });

  it("keep the cemetery: one by its gate, and one by the place of the next grave, however many lie there", () => {
    for (const dead of [0, 1, 30]) {
      const { at, cemetery: { next } } = about([], { dead });
      expect(Math.hypot(at("priest").x - CEMETERY_GATE.x, at("priest").z - CEMETERY_GATE.z)).toBeLessThan(3);
      const { x, z } = at("undertaker");
      expect(Math.hypot(x - next!.x, z - next!.z)).toBeCloseTo(Math.hypot(1, 1.5));
      expect(z).toBeLessThan(next!.z - 1);
    }
    // Once there is no more room, by the last grave that was dug, however many share one after that.
    const full = about([], { dead: 200 });
    expect(full.cemetery.next).toBeNull();
    const last = full.cemetery.graves.findLast((_, index) => hasOwnGrave(index))!;
    expect(Math.hypot(full.at("undertaker").x - last.x, full.at("undertaker").z - last.z)).toBeLessThan(2);
  });

  it("stand by a grave but never in the cemetery's fence, wherever in it the next one is to be", () => {
    for (let dead = 0; layCemetery(dead).next; dead += 1) {
      const { at, cemetery: { next, walls } } = about([], { dead });
      const by = at("undertaker");
      expect(Math.min(...walls.map((wall) => distanceTo(wall, by))), `${dead} dead`).toBeGreaterThan(0.6);
      expect(Math.hypot(by.x - next!.x, by.z - next!.z), `${dead} dead`).toBeCloseTo(Math.hypot(1, 1.5));
    }
  });

  it("are known before anything is built: each once, whatever levels a building may have", () => {
    expect(villagersOf(LOOK, []).toSorted()).toEqual(ALWAYS);
    expect(villagersOf(LOOK, ["smithy", "healer", "nowhere"]).toSorted()).toEqual([...ALWAYS, "bonesetter", "smith"].sort());
  });
});
