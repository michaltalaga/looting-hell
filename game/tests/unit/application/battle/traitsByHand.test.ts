import { describe, expect, it } from "vitest";
import type { TacticalState } from "../../../../src/domain/battle/tacticalState";
import { FreeSpace } from "../../../../src/rules/battle/free/freeSpace";
import { weaponOf } from "../../support/battleFixtures";
import { FIELD, fightOf, IDLE } from "../../support/fightByHand";
import { having, HITTING, one, traitOf } from "../../support/traitsAtWork";

const BOING = traitOf("stun", { share: 0.5 }, { id: "boing", name: "Boing" });
const RING = traitOf("ring", { points: 3 }, { id: "ring", name: "Ring the bell" });
const PAN = having(weaponOf("Pan", { points: 2, damage: [2, 2] }), BOING);
const BELL = having(weaponOf("Bell", { points: 2, noise: 60 }), RING);
const NAILS = traitOf("nails", { share: 0.5, metres: 6, degrees: 90 }, { id: "nails", name: "Nails" });
const GUN = having(weaponOf("Gun", { points: 2, reach: 9, damage: [2, 2] }), traitOf("loads", { points: 2 }), NAILS);
const PLAIN_GUN = having(weaponOf("Gun", { points: 2, reach: 9, damage: [2, 2] }), traitOf("loads", { points: 2 }));
const SHOOTING = { a: [12, 4], z: [12, 10] } as const;
/** Longer than any blow and what the enemy does after it, in seconds. */
const LONG = 12;

/** A fight in which every blow lands, and a's weapon is this one. */
function armedWith(weapon: typeof PAN, places: Parameters<typeof fightOf>[0], more: Partial<TacticalState> = {}, rules: Parameters<typeof fightOf>[5] = {}) {
  const fight = fightOf(places, { arms: { a: [weapon] }, ...more }, IDLE, FIELD, undefined, { random: HITTING(), ...rules });
  const { battle, view } = fight;
  return {
    ...fight,
    ask: (traitId: string, fighterId = "a") => battle.handle({ type: "askFor", fighterId, traitId }),
    asks: () => battle.asks.map(({ label, enabled, isAsked }) => ({ label, enabled, isAsked })),
    news: () => view.last.newsLine ?? "",
    aims: () => battle.highlights.aims,
  };
}
const besideEachOther = { a: [12, 4], z: [12, 5], y: [4, 30] } as const;

describe("telling a fighter to do something of their own", () => {
  it("offers it to whoever acts, and to nobody else", () => {
    const { asks, choose, end, wait } = armedWith(PAN, { ...besideEachOther, b: [4, 4] });
    expect(asks()).toEqual([]);
    choose("a");
    expect(asks()).toEqual([{ label: "Boing", enabled: true, isAsked: false }]);
    choose("b");
    expect(asks()).toEqual([]);
    choose("a");
    end();
    wait(LONG);
    expect(asks()).toEqual([]);
  });

  it("strikes so once, where told to: the next click on an enemy, and plain blows after it", () => {
    const { ask, asks, battle, choose, one, strike, view, wait } = armedWith(PAN, besideEachOther);
    choose("a");
    ask("boing");
    expect(asks()[0]).toMatchObject({ isAsked: true });
    expect(view.last.hint).toContain(BOING.rule);
    strike("z");
    expect(battle.state.battle.fighters.find(({ id }) => id === "a")?.blow).toMatchObject({ traitId: "boing" });
    wait(2);
    expect(one("z")).toMatchObject({ woundsLeft: 8, ails: [{ kind: "stunned" }] });
    expect(asks()[0]).toMatchObject({ enabled: false, isAsked: false });
    strike("z");
    wait(2);
    expect(one("z").woundsLeft).toBe(6);
  });

  it("is a plain blow again when asked for a second time, let go of, or once somebody else is chosen", () => {
    const { ask, asks, battle, choose } = armedWith(PAN, { ...besideEachOther, b: [4, 4] });
    choose("a");
    const undone = [() => ask("boing"), () => battle.handle({ type: "letGo" }), () => {
      choose("b");
      choose("a");
    }];
    for (const undo of undone) {
      ask("boing");
      expect(asks()[0]?.isAsked).toBe(true);
      undo();
      expect(asks()[0]?.isAsked).toBe(false);
      expect(battle.state.activation?.fighterId).toBe("a");
    }
  });

  it("says what came of it in the news, and what whoever is stunned does", () => {
    const { ask, choose, news, strike, view, wait } = armedWith(PAN, besideEachOther);
    choose("a");
    ask("boing");
    strike("z");
    wait(2);
    expect(news()).toMatch(/Boing.*hits.*stunned/);
    expect(view.last.enemies.find(({ id }) => id === "z")?.status).toBe("Stunned");
  });

  it("tells of whoever a blow has sent into somebody, and of blood lost as a round ends", () => {
    const mallet = having(weaponOf("Mallet", { points: 2, damage: [2, 2] }), traitOf("knock-back", { metres: 2, crash: 1 }), traitOf("bleed", { damage: 2, rounds: 3 }));
    const { choose, end, news, one, strike, wait } = armedWith(mallet, { a: [12, 4], z: [12, 5], y: [12, 6.2] }, {}, { space: new FreeSpace(FIELD) });
    choose("a");
    strike("z");
    wait(2);
    expect(news()).toMatch(/flying into y\..*bleeds/iu);
    expect([one("z").woundsLeft, one("y").woundsLeft]).toEqual([6, 8]);
    end();
    wait(LONG, () => news().includes("loses blood"));
    expect(news()).toContain("loses blood");
    expect(one("z").woundsLeft).toBe(4);
  });

  it("can't be had for more points than are left, and says so", () => {
    const { ask, asks, battle, choose, go, wait } = armedWith(PAN, { a: [12, 4], z: [12, 12] });
    choose("a");
    go(12, 7);
    wait(LONG, () => battle.state.battle.fighters.every(({ route }) => route.length === 0));
    expect(asks()[0]).toMatchObject({ enabled: false });
    expect(battle.asks[0]?.reason).toBeTruthy();
    ask("boing");
    expect(battle.asks[0]?.enabled).toBe(false);
  });

  it("rings a bell at once, in the fight for points and before it for nothing", () => {
    const { ask, battle, choose, heard, wait } = armedWith(BELL, { a: [12, 4], z: [12, 12] });
    choose("a");
    ask("ring");
    wait(1);
    expect(heard).toContain("called a");
    expect(battle.turn).toMatchObject({ left: 1 });
  });

  it("offers the bell while the band walks about unnoticed, to one picked alone, but no blows", () => {
    const walking = { phase: "walking", unaware: ["z"], watches: [["z"]], round: 0 } as const;
    const { asks, battle, choose, ask, heard, wait } = armedWith(BELL, { a: [12, 4], b: [14, 4], z: [12, 30] }, walking);
    expect(asks()).toEqual([]);
    choose("a");
    expect(asks()).toEqual([{ label: "Ring the bell", enabled: true, isAsked: false }]);
    ask("ring");
    wait(3, () => heard.includes("heard"));
    expect(heard).toContain("heard");
    expect(battle.state.phase).toBe("walking");

    const pan = armedWith(PAN, { a: [12, 4], b: [14, 4], z: [12, 30] }, walking);
    pan.choose("a");
    expect(pan.asks()).toEqual([]);
  });
});

describe("what a blow is told to do before it is struck", () => {
  it("names whoever else in sight it strikes, only while it is asked for", () => {
    const { ask, aims, choose } = armedWith(GUN, { a: [12, 4], z: [12, 7], y: [13, 8] });
    choose("a");
    expect(aims().find(({ fighterId }) => fighterId === "z")?.alsoStruck ?? []).toEqual([]);
    ask("nails");
    expect(aims().find(({ fighterId }) => fighterId === "z")?.alsoStruck).toEqual(["y"]);
  });

  it("marks nobody who can't be struck so", () => {
    const { ask, battle, choose, strike } = armedWith(GUN, { a: [12, 4], z: [12, 12] });
    choose("a");
    expect(battle.highlights.targets).toHaveLength(1);
    ask("nails");
    expect(battle.highlights.targets).toHaveLength(0);
    strike("z");
    expect(battle.state.activation?.did.some(({ type }) => type === "strike")).toBeFalsy();
  });
});

describe("a weapon that has to be loaded, as the player sees it", () => {
  it("says beforehand that ending the turn loads it, and only then", () => {
    const { choose, strike, view, wait } = armedWith(GUN, { a: [12, 4], z: [12, 10] });
    choose("a");
    const usual = view.last.actions;
    strike("z");
    wait(2);
    const labels = (actions: typeof usual) => actions.map(({ label }) => label);
    expect(labels(usual)).toContain("End activation");
    expect(labels(view.last.actions)).toContain("Load and end");
  });

  it("offers loading over the head of whoever has shot, for the points they have left", () => {
    const { asks, battle, choose, heard, one, strike, view, wait } = armedWith(PLAIN_GUN, SHOOTING);
    const statusOf = (id: string) => view.last.fighters.find((card) => card.id === id)?.status;
    choose("a");
    expect(asks()).toEqual([]);
    const loaded = statusOf("a");
    strike("z");
    wait(2);
    expect(asks()).toEqual([{ label: "Load", enabled: true, isAsked: false }]);
    expect(battle.asks[0]?.cost).toBe("2 points");
    expect(statusOf("a")).toMatch(/not loaded/);
    expect(loaded).not.toMatch(/not loaded/);

    battle.handle(battle.asks[0]!.intent);
    expect(heard).toContain("loaded a");
    expect(asks()).toEqual([]);
    expect(one("a").unloaded).toBeUndefined();
    // Nothing is left of their turn, which is over by itself.
    wait(1, () => heard.includes("activationEnded a"));
    expect(heard).toContain("activationEnded a");
  });

  it("goes on saying that it is empty once there is too little left to load it, and why it can't be", () => {
    const { asks, battle, choose, go, strike, view, wait } = armedWith(PLAIN_GUN, SHOOTING);
    choose("a");
    strike("z");
    wait(2);
    const whenItCould = view.last.hint;
    go(12, 3);
    wait(2);
    expect(asks()).toEqual([{ label: "Load", enabled: false, isAsked: false }]);
    expect(battle.asks[0]?.reason).toBeTruthy();
    battle.handle(battle.asks[0]!.intent);
    expect(battle.state.battle.fighters.find(({ id }) => id === "a")?.unloaded).toEqual(["Gun"]);
    expect(view.last.hint).not.toBe(whenItCould);
  });

  it("takes the order to load while the shot is still on its way, and has it done after that", () => {
    const { battle, choose, heard, strike, wait } = armedWith(PLAIN_GUN, SHOOTING);
    choose("a");
    strike("z");
    expect(battle.asks).toHaveLength(1);
    battle.handle(battle.asks[0]!.intent);
    expect(heard).not.toContain("loaded a");
    wait(3, () => heard.includes("loaded a"));
    expect(heard).toContain("loaded a");
    expect(one(battle.state, "z").woundsLeft).toBeLessThan(9);
  });
});
