import { describe, expect, it } from "vitest";
import { partsOf } from "../../../src/domain/model/permit";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";

const { permits = [], loot, missions, drolleries = [] } = LOOTING_HELL;

describe("the permits of Looting Hell", () => {
  it.each(permits)("$name: every paper of it is won on a mission, and somebody asks for it only once all of them are won", ({ id }) => {
    const wonOn = partsOf(id, loot).map((part) => missions.find(({ reward }) => reward.some(({ lootId }) => lootId === part.id))?.id);
    expect(wonOn).not.toContain(undefined);
    const [asking, ...others] = missions.filter(({ guards }) => guards.groups.some(({ asksFor }) => asksFor === id));
    expect(others).toEqual([]);
    const dueAfter = (missionId: string | undefined): readonly string[] => (missions.find((mission) => mission.id === missionId)?.after ?? []).flatMap((before) => [before, ...dueAfter(before)]);
    expect(dueAfter(asking?.id)).toEqual(expect.arrayContaining(wonOn as string[]));
  });

  it.each(permits)("$name: its notice and its missions come and go with one funny thing", ({ id, notice }) => {
    expect(drolleries.map((drollery) => drollery.id)).toContain(notice.drollery);
    const papers = new Set(partsOf(id, loot).map((part) => part.id));
    for (const mission of missions.filter(({ reward }) => reward.some(({ lootId }) => papers.has(lootId)))) expect(mission.drollery, mission.id).toBe(notice.drollery);
  });
});
