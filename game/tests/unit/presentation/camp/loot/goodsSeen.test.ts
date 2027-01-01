import { beforeEach, describe, expect, it } from "vitest";
import type { ClientModel } from "../../../../../src/application/view/haulModel";
import { ClientTag } from "../../../../../src/presentation/camp/loot/clientTag";
import { Goods, PASSING } from "../../../../../src/presentation/camp/loot/goods";
import { GoodsSeen } from "../../../../../src/presentation/camp/loot/goodsSeen";
import type { Find, Haul } from "../../../../../src/presentation/camp/loot/loot";
import { PriceTag } from "../../../../../src/presentation/camp/loot/priceTag";
import { Clock } from "../../../../../src/presentation/camp/onFoot/going/clock";
import { looseIn } from "../../../../../src/presentation/figures/looseThing";
import { Quaternion } from "../../../../../src/presentation/space/quaternion";
import { Vector3 } from "../../../../../src/presentation/space/vector3";
import { WrittenPicture } from "../../../support/writtenPicture";
import { LOOK, settle } from "../campFixtures";

const STEP = 0.05;
/** Longer than anything here goes on for, in seconds. */
const LONG = 20;
const GROUND = 2;
/** Everybody's hands and arms are a metre over where they stand. */
const STANDS: Readonly<Record<string, Vector3>> = { a: new Vector3(0, GROUND, 0), client: new Vector3(0, GROUND, 5) };
const LANDS = { x: 0, z: 0.8, turn: 0 };
const [PAINTING, CHALICE] = ["/painting.glb", "/chalice.glb"];

class CountedTag extends PriceTag {
  told = 0;
  private isNow = false;

  override tell(isTold: boolean): void {
    if (isTold && !this.isNow) this.told += 1;
    this.isNow = isTold;
    super.tell(isTold);
  }

  get isRead(): boolean {
    return this.isNow;
  }
}

const find = (lootId: string, inArms: boolean): Find & { readonly price: CountedTag } => ({ lootId, share: 1, funds: 40, isCoin: false, by: "a", inArms, price: new CountedTag("40"), takenTo: null });
const MODEL: ClientModel = { villagerId: "client", name: "Heyn", trade: "Fence", waits: "Waits", verdict: "Pays", isServed: true, takes: null };

let picture: WrittenPicture;
let clock: Clock;
let goods: Goods;
let seen: GoodsSeen;

beforeEach(() => {
  picture = new WrittenPicture();
  clock = new Clock();
  goods = new Goods(clock, () => undefined);
  const handOf = (id: string) => STANDS[id]?.add(new Vector3(0, 1, 0)) ?? null;
  const band = { jointOf: handOf, inArmsOf: (id: string) => (handOf(id) ? looseIn(handOf(id)!, Quaternion.Identity()) : null) };
  seen = new GoodsSeen({ engine: picture, band, look: LOOK, goods, groundAt: () => GROUND });
});

const partsNow = () => {
  seen.update();
  return picture.shown.map(({ part }) => part);
};
const placeOf = (part: string) => picture.shown.find((shown) => shown.part === part)?.at;
/** Lets all of it go on, and gives what is in the picture at each moment. */
async function watch(haul: Haul, of: ReadonlyMap<string, { readonly inArms: number | null; readonly inPack: readonly number[] }>, begin: () => void, look: () => void): Promise<void> {
  goods.begin(haul, { of, brings: haul.client?.takes?.broughtBy ?? null });
  seen.makeReady();
  await settle();
  expect(seen.loading).toBe(false);
  begin();
  for (let now = 0; now < LONG; now += STEP) {
    clock.pass(STEP);
    goods.pass();
    seen.update();
    look();
  }
}

describe("what is seen of all that a band brings home", () => {
  const finds = () => [find("painting", true), find("chalice", false)];

  it("is with whoever has it on them for as long as they do, and nowhere else", async () => {
    const [painting, chalice] = finds();
    goods.begin({ finds: [painting!, chalice!], client: null }, { of: new Map([["a", { inArms: 0, inPack: [1] }]]), brings: null });
    seen.makeReady();
    await settle();
    expect(seen.burdens.get("a")).toEqual({ inArms: { model: PAINTING, isShown: false }, pack: LOOK.pack });
    expect(partsNow()).toEqual([]);
    expect(seen.isSettled).toBe(false);
  });

  it("is each thing thrown down on the ground, its price read while it is sold and only then, and gold that goes to whoever sold it", async () => {
    const [painting, chalice] = finds();
    const [landed, read, together] = [new Set<string>(), new Set<string>(), [] as number[]];
    let coins = 0;
    await watch({ finds: [painting!, chalice!], client: null }, new Map([["a", { inArms: 0, inPack: [1] }]]), () => goods.sell("a", { x: 0, z: 0, turn: 180 }, LANDS), () => {
      for (const part of [PAINTING, CHALICE]) {
        const place = placeOf(part);
        if (place && Math.abs(place.y - GROUND) < 0.05 && Math.hypot(place.x - LANDS.x, place.z - LANDS.z) < 0.8) landed.add(part);
      }
      const isRead = [painting!, chalice!].filter(({ price }) => price.isRead);
      together.push(isRead.length);
      for (const { lootId } of isRead) read.add(lootId);
      if (picture.shown.some(({ part }) => part === "coin")) coins += 1;
    });
    expect([...landed].toSorted()).toEqual([CHALICE, PAINTING]);
    expect([painting!.price.told, chalice!.price.told]).toEqual([1, 1]);
    expect(Math.min(...together)).toBe(0);
    expect(coins).toBeGreaterThan(0);
    // All of it is gone, and so is what was in their arms; the empty pack stays on their back.
    expect(partsNow()).toEqual([]);
    expect(seen.burdens.get("a")).toEqual({ inArms: null, pack: LOOK.pack });
    expect(seen.isSettled).toBe(true);
  });

  it("is what the mission was done for on its way from arms to arms, and then in the client's, its front to whoever comes", async () => {
    const client = { villagerId: "client", tag: new ClientTag(MODEL), isServed: true, takes: { propId: "strongbox", broughtBy: "a" }, pays: [] };
    const box = "/props/strongbox.glb";
    let between = 0;
    await watch({ finds: [], client }, new Map(), () => {
      // One and the same thing is never seen twice.
      expect(partsNow()).toEqual([]);
      expect([...seen.burdens.keys()].toSorted()).toEqual(["a", "client"]);
      expect(seen.burdens.get("a")!.inArms).toEqual({ model: box, isShown: false });
      expect(goods.passOn("a", "client", 1)).toBeCloseTo(1 + PASSING);
    }, () => {
      const at = placeOf(box);
      if (!at) return;
      between += 1;
      expect(at.z).toBeGreaterThanOrEqual(0);
      expect(at.z).toBeLessThanOrEqual(5);
    });
    expect(between * STEP).toBeCloseTo(PASSING, 0);
    expect(seen.burdens.get("a")!.inArms).toBeNull();
    expect(seen.burdens.get("client")!.inArms).toEqual({ model: box, isShown: true });
    expect(seen.client).toMatchObject({ villagerId: "client" });
    goods.isSettled();
    expect([seen.client, seen.isSettled]).toEqual([null, true]);
  });

  it("is what a mission pays with, coin and things, from the client's hand into whoever's who brought it", async () => {
    const pays = [{ lootId: "gold", share: 1, funds: 60, isCoin: true, pieces: 60 }, { lootId: "ring", share: 1, funds: 0, isCoin: false, pieces: 1 }];
    const client = { villagerId: "client", tag: new ClientTag(MODEL), isServed: true, takes: null, pays };
    const parts = new Set<string>();
    await watch({ finds: [], client }, new Map(), () => goods.pay("a", [{ by: "client", at: 1 }, { by: "client", at: 2 }]), () => {
      for (const { part } of picture.shown) parts.add(part);
    });
    expect([...parts].toSorted()).toEqual(["/ring.glb", "coin"]);
    expect(partsNow()).toEqual([]);
  });
});
