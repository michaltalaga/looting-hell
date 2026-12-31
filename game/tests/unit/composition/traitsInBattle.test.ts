import { describe, expect, it } from "vitest";
import { previewMuster } from "../../../src/application/queries";
import { traitsWith } from "../../../src/domain/battle/traits";
import type { CampaignState } from "../../../src/domain/model/campaign";
import type { RecruitType } from "../../../src/domain/model/warband";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { context, mustered, newCampaign } from "../support/fixtures";
import { begin, openedBattle } from "../support/playedBattle";

const [MOB] = LOOTING_HELL.warbandTypes;
const hasTrait = (id: string) => LOOTING_HELL.abilities.some((ability) => ability.id === id && ability.trait);
/** What the content gives this type to have in battle at so many steps up, whatever they hold. */
const ownOf = ({ abilities }: RecruitType, advances: number) => abilities.flatMap(({ id, fromLevel = 1 }) => (hasTrait(id) && fromLevel <= advances + 1 ? [id] : []));

/** A battle fought by one fighter of each type of the band, all so many steps up. */
function foughtByAll(advances: number) {
  const ctx = context();
  const campaign = newCampaign(ctx);
  const [model] = campaign.warband.fighters;
  const fighters = MOB!.recruits.map((type) => ({ ...model!, id: type.id, name: type.name, recruitId: type.id, equipment: type.equipment, abilities: type.abilities, stats: type.stats, advances }));
  const state: CampaignState = { ...campaign, warband: { ...campaign.warband, fighters } };
  const { battle } = openedBattle({ roster: previewMuster(ctx, mustered(ctx, state)).roster });
  return battle;
}

describe("what the content gives fighters of their own", () => {
  it.each([0, 1])("is theirs on the board, once they are %s steps up, and what their weapons do is their weapons'", (advances) => {
    const { state } = foughtByAll(advances);
    for (const type of MOB!.recruits) {
      const fighter = state.battle.fighters.find(({ id }) => id === type.id) ?? expect.fail(`${type.id} isn't there`);
      expect((fighter.traits ?? []).map(({ id }) => id), type.id).toEqual(ownOf(type, advances));
      for (const { id, traits = [] } of state.arms?.[type.id] ?? []) {
        const { abilities = [] } = LOOTING_HELL.equipment.find((item) => item.id === id)!;
        expect(traits.map((trait) => trait.id), id).toEqual(abilities.map((ability) => ability.id).filter(hasTrait));
      }
    }
  });

  it("goes before the same of their weapon: the leader swings the pan in a way of their own", () => {
    const { battle } = openedBattle();
    begin(battle);
    const leader = battle.state.battle.fighters.find(({ recruitId }) => recruitId === "leader")!;
    const pan = battle.state.arms![leader.id]!.find(({ id }) => id === "frying-pan")!;
    battle.handle({ type: "chooseFighter", fighterId: leader.id });
    const stuns = traitsWith(leader, pan, battle["deps"].session.context).filter(({ kind }) => kind.id === "stun");
    expect(stuns).toHaveLength(1);
    expect(leader.traits).toContainEqual(stuns[0]!.trait);
    expect(battle.asks.map(({ label }) => label)).toEqual([stuns[0]!.trait.name]);
  });
});
