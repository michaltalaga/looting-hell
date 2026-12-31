import { describe, expect, it } from "vitest";
import { BandCommander } from "../../../../../src/application/battle/tactics/commander/bandCommander";
import type { TacticalState } from "../../../../../src/domain/battle/tacticalState";
import type { Weapon } from "../../../../../src/domain/battle/weapon";
import { TacticalAi } from "../../../../../src/rules/battle/tactics/tacticalAi";
import { tacticalContext, weaponOf } from "../../../support/battleFixtures";
import { fightWith, having, HITTING, strikes, sturdy, traitOf } from "../../../support/traitsAtWork";

const STUN = traitOf("stun", { share: 0.5 });
const PAN = having(weaponOf("pan", { damage: [8, 8] }), STUN);
const context = tacticalContext(HITTING());
/** What the enemy may do beside them in a turn: a great deal, or hardly anything. */
const [MAUL, STICK] = [weaponOf("maul", { damage: [9, 9] }), weaponOf("stick", { damage: [1, 1] })];

/** Each who leads fighters by themselves: the enemy, and whoever plays the band in a simulated battle. */
const LEADERS = [["the enemy", new TacticalAi()], ["the band's commander", new BandCommander()]] as const;

describe.each(LEADERS)("%s, whose fighter has a stunning blow", (_who, leader) => {
  const against = (theirs: Weapon, { woundsLeft = 30 } = {}) => fightWith([sturdy("a", "south", 10, 8, context), sturdy("x", "north", 10, 9, context, { woundsLeft })], { a: [PAN], x: [theirs] });
  const struck = (state: TacticalState) => leader.decide(state, "south", context);

  it("strikes it at somebody dangerous, once, and goes on with plain ones", () => {
    const fight = against(MAUL);
    expect(struck(fight)).toMatchObject({ type: "strike", targetId: "x", trait: STUN.id });
    const next = struck(strikes(fight, { trait: STUN.id }).state);
    expect(next).toMatchObject({ type: "strike", targetId: "x" });
    expect(next).not.toHaveProperty("trait");
  });

  it("does all the damage there is to somebody harmless, or who falls by a plain blow", () => {
    for (const fight of [against(STICK), against(MAUL, { woundsLeft: 8 })]) {
      const order = struck(fight);
      expect(order).toMatchObject({ type: "strike", targetId: "x" });
      expect(order).not.toHaveProperty("trait");
    }
  });
});
