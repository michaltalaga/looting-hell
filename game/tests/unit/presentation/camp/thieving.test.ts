import { describe, expect, it } from "vitest";
import type { FindModel } from "../../../../src/application/view/findModel";
import { CampBearers } from "../../../../src/presentation/camp/components/bearers";
import { thingsWithComponents } from "../../../../src/presentation/camp/components/bearersInCamp";
import type { Stance } from "../../../../src/presentation/camp/onFoot/performer";
import type { Placement } from "../../../../src/presentation/camp/road/arrangeBand";
import { arrangeVillagers } from "../../../../src/presentation/camp/road/arrangeVillagers";
import { layCemetery } from "../../../../src/presentation/camp/road/cemetery";
import { Hoard } from "../../../../src/presentation/camp/road/hoard";
import { POSES } from "../../../../src/presentation/camp/road/poses";
import { layRoad } from "../../../../src/presentation/camp/road/roadPlan";
import type { CampModels } from "../../../../src/presentation/camp/stage/campModels";
import { Thieving } from "../../../../src/presentation/camp/stage/thieving";
import { Vector3 } from "../../../../src/presentation/space/vector3";
import { find, LOOK, LOOK_WITH_STRAY, YET_TO_FIGHT } from "./campFixtures";

const PLAN = layRoad([{ id: "stall", heals: false }]);
const LYING_DOWN: Stance = { x: 0, z: 0, turn: 0, pose: POSES.gnaw };
const bootOf = (whose: string): FindModel => ({ ...find("boot"), id: `boot ${whose}`, whose });

/** A stray in the made-up camp who has brought these already, with what stands there written down; and nobody goes near what is `guarded`, by its id or by who lies in it. */
function thiefWith({ brought = [] as readonly string[], dead = [] as readonly string[], guarded = [] as readonly string[], look = LOOK_WITH_STRAY } = {}) {
  const there = new Map<string, boolean>();
  const models = {
    place: (name: string) => void there.set(name, there.get(name) ?? true),
    show: (name: string, isSeen: boolean) => void there.set(name, isSeen),
    isShown: (name: string) => there.get(name) ?? false,
    keepOnly: (kept: (name: string) => boolean) => {
      for (const name of [...there.keys()]) if (!kept(name)) there.delete(name);
    },
    boundsOf: () => ({ min: Vector3.Zero(), max: Vector3.One() }),
  };
  let stance: Stance | null = null;
  const hoard = new Hoard({ brought: { ids: brought, lying: brought.map((id, place) => ({ id, place })) } }, 0);
  const places = { buildings: [], cemetery: layCemetery(dead.length), drolleries: [], bedsides: [] };
  const bearers = new CampBearers();
  bearers.settle(thingsWithComponents(look, { ...places, dead }));
  const thieving = new Thieving({
    models: models as unknown as CampModels,
    plan: PLAN,
    look: { ...look, lootModel: (kind) => (kind === "undrawn" ? null : `${kind}.glb`) },
    whereabouts: { hoard },
    bearers,
    isLeftAlone: ({ id, whose }) => !guarded.includes(whose ?? id),
    stanceOf: () => stance,
  });
  const residents = arrangeVillagers(look, places);
  return {
    thieving,
    hoard,
    bearers,
    residents,
    /** Where things are put down. */
    heap: bearers.with("hoards").map(({ at }) => at),
    /** What stands in the camp under each name, and whether it is seen. */
    there,
    /** Has him be so from now on. */
    be: (how: Partial<Stance>) => (stance = { ...LYING_DOWN, ...how }),
    settle: (finds: readonly FindModel[]) => thieving.settle({ finds, lastBattle: YET_TO_FIGHT }, residents),
    seen: () => thieving.seen.map(({ find: { id } }) => id),
  };
}

describe("a camp's thief", () => {
  it("has something of it lie at home as the player comes in, and goes for another, while all others are about as ever", () => {
    const { settle, seen, there, hoard, residents } = thiefWith();
    const settled = settle([find("ham"), find("goose")]);
    const him = settled.find(({ id }) => id === "stray");
    expect(seen()).toHaveLength(1);
    expect(hoard.next?.id).not.toBe(seen()[0]);
    expect([...there.values()], "what he goes for stands ready, unseen").toEqual([true, false]);
    expect(him?.doing).toBe("steal");
    expect(him?.round?.some(({ brings }) => brings === hoard.next?.kind)).toBe(true);
    expect(settled.filter((one) => one !== him)).toEqual(residents.filter(({ id }) => id !== "stray"));
  });

  it("is about at home, with nothing there, while there is nothing to be had", () => {
    const { settle, seen, there, residents } = thiefWith();
    expect(settle([])).toMatchObject(residents);
    expect(seen()).toEqual([]);
    expect(there.size).toBe(0);
  });

  it("is nobody in a camp where nobody robs, however much there is to be had", () => {
    const { settle, there, residents, hoard } = thiefWith({ look: { ...LOOK_WITH_STRAY, villager: (id) => LOOK.villager(id) } });
    expect(settle([find("ham"), find("goose")])).toEqual(residents);
    expect(hoard.next).toBeNull();
    expect(there.size).toBe(0);
  });

  it("has laid a thing down once he lies there without it in his mouth, at the place it was for", () => {
    const { settle, seen, be, thieving, hoard, heap } = thiefWith();
    settle([find("ham"), find("goose")]);
    const [first] = seen();
    const place = heap[hoard.nextPlace]!;
    expect(thieving.hasLaidDown(), "nobody sees him").toBe(false);
    be({ ...place, pose: { ...POSES.gnaw, inMouth: "ham" } });
    expect(thieving.hasLaidDown(), "it is in his mouth still").toBe(false);
    be({ ...place, pose: POSES.doze });
    expect(thieving.hasLaidDown(), "he is doing something else").toBe(false);
    be(heap[0]!);
    expect(thieving.hasLaidDown(), "he is at what he brought before").toBe(false);
    be(place);
    expect(thieving.hasLaidDown()).toBe(true);
    expect(seen()).toHaveLength(2);
    expect(seen()[0]).toBe(first);
    expect(thieving.names).toHaveLength(2);
    expect(thieving.hasLaidDown(), "it is laid down but once").toBe(false);
  });

  it("robs a grave of what is of whoever lies in it, and nothing that is guarded", () => {
    const goesFor = (guarded: readonly string[]) => {
      const { settle, hoard, bearers } = thiefWith({ dead: ["f1", "far off", "further off", "f2"], guarded });
      settle([find("horn")]);
      const settled = settle([bootOf("f1"), bootOf("f2"), find("horn")]);
      const [him, priest] = ["stray", "priest"].map((who) => settled.find(({ id }) => id === who)!) as [Placement, Placement];
      return { find: hoard.next, him, priest, graveOf: (id: string) => bearers.with("robbed").find(({ whose }) => whose === id)?.at };
    };
    const [atFirst, atSecond, atNone] = [goesFor(["f2"]), goesFor(["f1"]), goesFor(["f1", "f2"])];
    expect(atFirst.him).toMatchObject({ ...atFirst.graveOf("f1"), doing: "paws-dig" });
    expect(atSecond.him).toMatchObject({ ...atSecond.graveOf("f2"), doing: "paws-dig" });
    const doneBy = ({ doing, round = [] }: Placement) => [doing, ...round.map((stop) => stop.doing)];
    expect(doneBy(atNone.priest), "he goes to graves").toEqual(["stand", "nod", "nod"]);
    expect(doneBy(atSecond.priest), "but not so near to where somebody is to be alone").toEqual(["stand", "nod"]);
    expect(atNone.find).toBeNull();
    expect(atNone.him.doing).toBe("doze");
  });

  it("takes away what isn't there any more, and shows nothing of what has no model", () => {
    const { settle, there, seen } = thiefWith({ brought: ["ham", "undrawn"] });
    settle([find("ham"), find("undrawn")]);
    expect(seen()).toEqual(["ham"]);
    settle([]);
    expect(there.size).toBe(0);
  });

  it("leaves what he has brought where it lies once he is no longer after such things, and stays at home", () => {
    const { settle, seen, there, residents, hoard } = thiefWith({ brought: ["ham"] });
    const settled = settle([find("ham"), find("goose")].map((one) => ({ ...one, isWanted: false })));
    expect(seen()).toEqual(["ham"]);
    expect([...there.values()], "nothing else stands ready").toEqual([true]);
    expect(hoard.next).toBeNull();
    const [him, before] = [settled, residents].map((all) => all.find(({ id }) => id === "stray")!) as [Placement, Placement];
    expect(him.doing, "he is at it, and then about as ever").toBe("gnaw");
    expect(him.round?.map(({ doing }) => doing)).toEqual([before.doing, ...(before.round ?? []).map(({ doing }) => doing)]);
  });
});
