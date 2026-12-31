import { describe, expect, it } from "vitest";
import { drolleriesNow } from "../../../src/application/drolleries/drolleries";
import { raidsOffered } from "../../../src/application/queries";
import { applyEvent } from "../../../src/domain/applyEvent";
import type { StateEvent } from "../../../src/domain/events";
import type { CampaignState } from "../../../src/domain/model/campaign";
import type { BattleReport } from "../../../src/domain/contracts/battleReport";
import { DEAD } from "../../../src/rules/standard/injuries";
import { context, newCampaign, report, run, sendEveryone } from "../support/fixtures";

const [CUSTOMS, DESK] = ["customs", "customs-desk"];
/** With these dice nothing turns up by chance any more. */
const NO_LUCK = { next: () => 0.999 };
const ctx = context(undefined, undefined, NO_LUCK);

/** How a battle went for those who were sent. */
type Went = (team: CampaignState) => BattleReport;

/** An ordinary raid out of the camp, and home again. */
function raid(state: CampaignState, went: Went = report): CampaignState {
  const [first] = raidsOffered(ctx, state);
  const team = sendEveryone(ctx, run(state, { type: "chooseMission", missionId: first!.id }, ctx));
  return run(run(team, { type: "recordBattle", report: went(team) }, ctx), { type: "enterCamp" }, ctx);
}
const withPainting: Went = (team) => report(team, { loot: [{ lootId: "painting", amount: 1, by: team.musterSelection[0]! }] });
const lost: Went = (team) => report(team, { winner: "them" });
const lostWithOneDead: Went = (team) => {
  const battle = lost(team);
  return { ...battle, fighters: battle.fighters.map((fighter, index) => (index === 1 ? { ...fighter, takenOut: { by: "an imp", injuryId: DEAD.id } } : fighter)) };
};
const seenAfter = (...came: readonly StateEvent[]) => came.reduce(applyEvent, raid(newCampaign(ctx), withPainting));
const isThere = (state: CampaignState) => [CUSTOMS, DESK].map((id) => drolleriesNow(state, ctx).includes(id!));

describe("the devil of Hell's customs, as the game ships", () => {
  it.each([
    { how: "by chance", seen: seenAfter({ type: "drolleriesTurnedUp", drolleryIds: [CUSTOMS!] }) },
    { how: "by an admin's switch", seen: seenAfter({ type: "drollerySwitchedOn", drolleryId: CUSTOMS! }) },
  ])("is still at his desk after any raid once he has been seen $how, and stops nobody who brings nothing", ({ seen }) => {
    expect(isThere(seen)).toEqual([true, true]);
    const homes = [report, lost, lostWithOneDead].map((went) => raid(seen, went));
    expect(homes.map(({ warband }) => (warband.dead ?? []).length > 0)).toEqual([false, false, true]);
    for (const home of homes) {
      expect(isThere(home)).toEqual([false, true]);
      expect(isThere(raid(raid(home)))).toEqual([false, true]);
    }
  });

  it("isn't there before he has been seen", () => {
    expect(isThere(raid(raid(newCampaign(ctx), withPainting)))).toEqual([false, false]);
  });
});
