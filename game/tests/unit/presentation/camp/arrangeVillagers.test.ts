import { describe, expect, it } from "vitest";
import { distanceTo } from "../../../../src/presentation/battle/room/lines";
import { arrangeBand } from "../../../../src/presentation/camp/road/arrangeBand";
import type { CampFighter, LivelyPlace } from "../../../../src/presentation/camp/road/arrangeBand";
import { arrangeVillagers, villagersOf } from "../../../../src/presentation/camp/road/arrangeVillagers";
import { CEMETERY_GATE, hasOwnGrave, layCemetery } from "../../../../src/presentation/camp/road/cemetery";
import type { Scenery } from "../../../../src/presentation/camp/road/gathering";
import { layRoad } from "../../../../src/presentation/camp/road/roadPlan";
import { LOOK, YARD } from "./campFixtures";

const plan = layRoad([{ id: "smithy", heals: false }, { id: "healer", heals: true }]);
const standing = (...levels: readonly (readonly [id: string, level: number])[]): readonly LivelyPlace[] => levels.map(([id, level]) => ({ plot: plan.plots.find((plot) => plot.id === id)!, level, life: LOOK.lifeAt(id), isWhole: true }));
const ALWAYS = ["porter", "priest", "undertaker"];

/** Who of the villagers is where, with these buildings, this many wounded and this many dead. */
function about(buildings: readonly LivelyPlace[], { hurt = 0, dead = 0, drolleries = [] as readonly string[] } = {}) {
  const band = Array.from({ length: hurt }, (_, index): CampFighter => ({ id: `f${index}`, recruitId: "rioter", leads: false, recovering: true, owed: false }));
  const { bedsides, beds } = arrangeBand(band, YARD, buildings);
  const cemetery = layCemetery(dead);
  const villagers = arrangeVillagers(LOOK, { buildings, cemetery, bedsides, drolleries });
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

  it("have more to do than one thing: they go round its places, at a building those of its level", () => {
    const round = (camp: ReturnType<typeof about>, id: string) => (camp.at(id).round ?? []).map(({ doing }) => doing);
    expect(round(about([]), "porter")).toEqual(["drink"]);
    expect(round(about(standing(["smithy", 1])), "smith")).toEqual(["nod"]);
    const { plot } = standing(["smithy", 1])[0]!;
    const [stop] = about([{ plot, level: 1, life: LOOK.lifeAt("smithy"), isWhole: true }]).at("smith").round!;
    expect(Math.hypot(stop!.x - plot.x, stop!.z - plot.z)).toBeCloseTo(Math.hypot(3, 2) * plot.scale);
    expect(round(about([], { dead: 1 }), "undertaker")).toEqual([]);
  });

  it("are at a thing that turns up with a drollery while that is there, high in it where they are to be, and never otherwise", () => {
    const cage: Scenery = { model: "cage", x: 5, z: 40, turn: 0, scale: 1.5, during: "tenant", keepers: [{ villager: "tenant", x: 1, out: 0, turn: 0, doing: "sit", high: 0.8 }] };
    const look = { ...LOOK, roadside: [...LOOK.roadside, cage] };
    const now = (drolleries: readonly string[]) => arrangeVillagers(look, { buildings: [], cemetery: layCemetery(0), bedsides: [], drolleries }).find(({ id }) => id === "tenant");
    const tenant = now(["dog", "tenant"])!;
    expect(tenant).toMatchObject({ doing: "sit", high: { over: expect.closeTo(0.8 * 1.5), foot: { x: cage.x, z: cage.z } } });
    expect(Math.hypot(tenant.x - cage.x, tenant.z - cage.z)).toBeCloseTo(1.5);
    expect([now([]), now(["dog"])]).toEqual([undefined, undefined]);
    expect([villagersOf(look, []), villagersOf(look, [], ["tenant"])].map((ids) => ids.includes("tenant"))).toEqual([false, true]);
  });

  it("climb a ladder to a place on their building's loft, but not while anything is built or torn down there", () => {
    const [smithy] = standing(["smithy", 1]) as [LivelyPlace];
    const [keeper] = smithy.life.keepers!;
    const up = { x: 1, out: 2, turn: 180, rungs: 14 };
    const life = { ...smithy.life, keepers: [{ ...keeper!, round: [{ x: 0, out: 1, turn: 0, doing: "keep-watch" as const, up }] }] };
    const round = (isWhole: boolean) => about([{ ...smithy, life, isWhole }]).at("smith").round!;
    const [stop] = round(true);
    const { plot } = smithy;
    expect(stop).toMatchObject({ doing: "keep-watch", up: { rungs: 14, scale: plot.scale } });
    expect(Math.hypot(stop!.up!.x - plot.x, stop!.up!.z - plot.z)).toBeCloseTo(Math.hypot(up.x, up.out) * plot.scale);
    expect(round(false)).toEqual([]);
  });

  it("look after all of the wounded and see to their own work by turns", () => {
    const tent = standing(["healer", 1]);
    const all = (hurt: number) => {
      const { round = [], ...first } = about(tent, { hurt }).at("bonesetter");
      return [first, ...round];
    };
    expect(all(0).map(({ doing }) => doing)).toEqual(["stand", "talk"]);
    expect(all(1).map(({ doing }) => doing)).toEqual(["tend", "stand", "tend", "talk"]);
    const rounds = all(3);
    expect(rounds.map(({ doing }) => doing)).toEqual(["tend", "stand", "tend", "talk", "tend", "stand"]);
    expect(new Set(rounds.filter(({ doing }) => doing === "tend").map(({ x, z }) => `${x} ${z}`)).size).toBe(3);
  });

  it("go to the newest graves, and stand clear of the fence there too", () => {
    expect(about([]).at("priest").round).toEqual([]);
    for (const dead of [1, 2, 5, 30, 200]) {
      const { at, cemetery: { graves, walls } } = about([], { dead });
      const visited = at("priest").round!;
      expect(visited).toHaveLength(Math.min(2, dead));
      const own = graves.filter((_, index) => hasOwnGrave(index));
      for (const stop of visited) {
        expect(own.slice(-2).some((grave) => Math.hypot(grave.x - stop.x, grave.z - stop.z) < 1.5), `${dead} dead`).toBe(true);
        expect(Math.min(...walls.map((wall) => distanceTo(wall, stop))), `${dead} dead`).toBeGreaterThan(0.6);
      }
    }
  });

  it("can be asked for a blessing without a funeral, where they pray or else where they stand, but not for a grave", () => {
    const { x, z, whenAsked } = about([]).at("priest");
    expect(whenAsked).toMatchObject([{ x, z, doing: "bless" }]);
    const { at } = about([], { dead: 3 });
    const { x: byX, z: byZ, turn } = at("priest").round![1]!;
    expect(at("priest").whenAsked).toEqual([{ x: byX, z: byZ, turn, doing: "bless" }]);
    expect(at("undertaker").whenAsked ?? []).toEqual([]);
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
