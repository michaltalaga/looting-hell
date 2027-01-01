import { describe, expect, it } from "vitest";
import { momentOf } from "../../../../../src/application/battle/tactics/picture/battleMoments";
import { boardShown } from "../../../../../src/application/battle/tactics/picture/boardShown";
import { FightersShown } from "../../../../../src/application/battle/tactics/picture/fightersShown";
import { swinging } from "../../../../../src/domain/battle/blow";
import type { Find } from "../../../../../src/domain/battle/plunder";
import type { Prize } from "../../../../../src/domain/battle/prize";
import { BLADE, battleOf, boardOf, fighterOf, USUAL_PLAYBACK, USUAL_STRIKE, weaponOf } from "../../../support/battleFixtures";
import { HOUSE, housed, TALL_HOUSE } from "../../../support/houses";

const [own, comrade, enemy] = [fighterOf("own", "south"), fighterOf("comrade", "south"), fighterOf("enemy", "north", { at: { x: 11, z: 10 } })];
const people = () => new FightersShown({ sideId: "south", kindOf: () => null, pack: "backpack" });
const find = (propId: string, bulk: Find["bulk"], carrierId: string | null): Find => ({ id: propId, lootId: propId, amount: 1, name: propId, propId, bulk, worth: 5, at: { x: 1, z: 1 }, carrierId, isKnown: true });
const prize = (more: Partial<Prize> = {}): Prize => ({ propId: "box", name: "the box", sideId: "south", at: { x: 3, z: 5 }, carrierId: null, wayOut: [], ...more });

describe("a fighter as shown", () => {
  it("is of the player's side or the enemy's, and looks as its band, its kind and its lasting injuries say", () => {
    const hurt = { ...own, lastingInjuries: ["lost-eye"] };
    const battle = battleOf([hurt, enemy]);
    const kind = { name: "Rioter", figure: "rioter-figure" } as never;
    const shown = new FightersShown({ sideId: "north", kindOf: ({ id }) => (id === "own" ? kind : null), pack: null });
    expect(shown.of(hurt, battle)).toMatchObject({ side: "enemy", guise: { warbandTypeId: "mob", recruitId: "rioter", figure: "rioter-figure", look: null, lastingInjuries: ["lost-eye"] } });
    expect(shown.of(enemy, battle)).toMatchObject({ side: "own", guise: { warbandTypeId: "company", figure: null, lastingInjuries: [] } });
  });

  it("has on them what they carry: small things in a pack, something large in both arms, what the band came for on their back", () => {
    const finds = [find("cup", "pocket", "own"), find("painting", "hands", "own"), find("bowl", "pocket", null)];
    const battle = battleOf([own, comrade, enemy], { prize: prize({ carrierId: "comrade" }), plunder: { sideId: "south", wayOut: [], finds } });
    const shown = people();
    expect(battle.fighters.map((fighter) => shown.of(fighter, battle).load)).toEqual([{ pack: "backpack", onBack: null, inArms: "painting" }, { pack: null, onBack: "box", inArms: null }, { pack: null, onBack: null, inArms: null }]);
    // Only of the band, and only where there is something so large, may anybody's arms be full.
    expect(battle.fighters.map((fighter) => shown.of(fighter, battle).mayFillArms)).toEqual([true, true, false]);
    const small = { ...battle, plunder: { ...battle.plunder!, finds: [finds[0]!] } };
    expect(shown.of(own, small).mayFillArms).toBe(false);
  });

  it("is the very same until something about it changes, and another as what it carries does", () => {
    const shown = people();
    const battle = battleOf([own, enemy], { prize: prize() });
    const before = shown.of(own, battle);
    expect(shown.of(own, { ...battle, clock: 7 })).toBe(before);
    expect(shown.of(own, { ...battle, prize: prize({ carrierId: "own" }) })).not.toBe(before);
    expect(shown.of({ ...own, facing: { x: 1, z: 0 } }, battle)).not.toBe(before);
  });

  it("strikes by a blow that says when it is let go and when it lands, and what flies, where something does", () => {
    const shown = people();
    const blowOf = (fighter: typeof own) => shown.of(fighter, battleOf([fighter, enemy])).blow!;
    const struck = blowOf(swinging(own, enemy, BLADE, 5, USUAL_STRIKE));
    expect(struck).toMatchObject({ targetId: "enemy", swungAt: 5, missile: null });
    expect(struck.swungAt).toBeLessThan(struck.landsAt);
    expect(struck.landsAt).toBeLessThan(struck.endsAt);
    const bow = { ...weaponOf("bow", { reach: 12 }), shoots: "arrow" as const };
    const shot = blowOf(swinging(own, enemy, bow, 5, USUAL_PLAYBACK.strike(bow, 8)));
    expect(shot.missile).toBe("arrow");
    expect(shot.letsGoAt).toBeLessThan(shot.landsAt);
  });
});

describe("everybody who may come into sight", () => {
  it("is all of a battle, and one of the band with each thing there is to carry", () => {
    const finds = [find("cup", "pocket", null), find("painting", "hands", null)];
    const cast = people().cast(battleOf([own, enemy], { prize: prize(), plunder: { sideId: "south", wayOut: [], finds } }));
    expect(cast.map(({ load: { pack, onBack, inArms } }) => [pack, onBack, inArms])).toEqual([[null, null, null], [null, null, null], [null, "box", null], ["backpack", null, null], [null, null, "painting"]]);
    expect(people().cast(battleOf([own, enemy]))).toHaveLength(2);
  });
});

describe("a board as shown", () => {
  it("knows its houses, with the ground inside and the doors that are theirs, and where the band comes in", () => {
    const { board, middle, doors } = housed({}, TALL_HOUSE);
    const shown = boardShown(board, [TALL_HOUSE]);
    const [house, ...others] = shown.houses;
    expect(others).toEqual([]);
    expect(house!.look).toBe(TALL_HOUSE.house);
    expect(house!.floor.at).toMatchObject({ x: middle.x, z: middle.z });
    expect(house!.floors).toHaveLength(3);
    expect(new Set(house!.doors.map(({ id }) => id))).toEqual(new Set([doors.west, doors.east]));
    expect(shown.comeInAt).toEqual(board.deployment[0]);
  });

  it("is the very same each time, and has no houses where nothing on it is one", () => {
    const board = boardOf({ pieces: [{ propId: "crate", at: { x: 5, z: 5 }, turn: 0 }] });
    const props = [HOUSE];
    const shown = boardShown(board, props);
    expect(shown.houses).toEqual([]);
    expect(boardShown(board, props)).toBe(shown);
  });
});

describe("something that happens in a battle", () => {
  it("is shown where it happened, and not at all where it is nothing to see", () => {
    const battle = battleOf([own, enemy]);
    expect(momentOf({ type: "prizeCarriedOut", fighterId: "own" } as never, battle)).toEqual({ type: "gotAway", at: own.at });
    expect(momentOf({ type: "brokenDown", fighterId: "own" }, battle)).toEqual({ type: "gaveWay", at: own.at });
    expect(momentOf({ type: "wentBack", to: 3 }, battle)).toEqual({ type: "wentBack" });
    expect(momentOf({ type: "fightEnded" } as never, battle)).toEqual({ type: "fightEnded", isFieldClear: false });
    expect(momentOf({ type: "swung", attackerId: "own", defenderId: "enemy", weaponId: "blade" }, battle)).toBeNull();
    expect(momentOf({ type: "fighterDown", fighterId: "nobody", by: "own" } as never, battle)).toBeNull();
  });
});
