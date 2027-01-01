import { describe, expect, it } from "vitest";
import { createCampaign } from "../../../src/application/newCampaign";
import { encounterOf, previewMuster } from "../../../src/application/queries";
import type { MissionDefinition } from "../../../src/domain/model/mission";
import { GATE_FIRST } from "../../../src/rules/starts/bandStarts";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { context } from "../support/fixtures";
import { FRAME, openedBattle } from "../support/playedBattle";

const ctx = context();
const OPENING = LOOTING_HELL.opening!;
/** The same fight with nobody before the gate, so that the band gets to it at once. */
const UNWATCHED: MissionDefinition = { ...OPENING, guards: { ...OPENING.guards, groups: OPENING.guards.groups.filter(({ behindUntil }) => behindUntil !== undefined) } };
/** Seconds until the band has got to the gate and struck it, at the most. */
const LONG_ENOUGH = 120;

describe("the small door in the gate of Hell, as the player sees it", () => {
  it("is shut until the gate has been struck, opens for each who comes out, which is told, and shuts behind them", () => {
    const { battle, view, shown: { battle: shows } } = openedBattle({ roster: previewMuster(ctx, createCampaign(ctx, "mad-megs-mob", GATE_FIRST)).roster, encounter: encounterOf(ctx, UNWATCHED) });
    const behind = battle.state.battle.barrier!.behind!.map(({ who }) => who.id);
    const isOpen = () => shows.picture.barrier!.door!.isOpen;
    const until = (holds: () => boolean) => {
      for (let passed = 0; passed < LONG_ENOUGH && !holds(); passed += FRAME) battle.frame(FRAME);
      return holds();
    };
    // Whoever draws them gets ready for those too, and shows none of them.
    expect(shows.cast.fighters.map(({ id }) => id)).toEqual(expect.arrayContaining(behind));
    expect(shows.picture.fighters.every(({ side }) => side === "own")).toBe(true);
    expect(isOpen()).toBe(false);

    battle.handle({ type: "pickEverybody" });
    battle.handle({ type: "pointAtBarrier" });
    expect(until(isOpen)).toBe(true);
    expect(shows.picture.barrier!.left).toBeLessThan(1);
    expect(shows.picture.fighters.filter(({ side }) => side === "enemy").map(({ id }) => id)).toEqual(behind.slice(0, 1));
    expect(view.last.newsLine).toContain("small door");
    expect(until(() => !isOpen())).toBe(true);
  });
});
