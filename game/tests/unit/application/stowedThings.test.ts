import { describe, expect, it } from "vitest";
import { stowedThings } from "../../../src/application/presenters/stowedThings";
import type { MissionDefinition } from "../../../src/domain/model/mission";
import { relicWonBy } from "../../../src/domain/model/mission";
import { context, newCampaign } from "../support/fixtures";

const ctx = context();
const camp = newCampaign(ctx);
const { missions, loot } = ctx.theme;
const isRelic = (mission: MissionDefinition) => relicWonBy(mission, loot) !== undefined;
const brings = missions.filter((mission) => mission.objective?.type === "bring" && !mission.rescue && !isRelic(mission));
const after = (done: readonly { readonly id: string }[]) => stowedThings({ ...camp, warband: { ...camp.warband, missionsDone: done.map(({ id }) => id) } }, ctx);

describe("what those who live in the camp were brought and keep", () => {
  it("is what each of them asked for, in the order it came", () => {
    const done = brings.toReversed();
    expect(done.length).toBeGreaterThan(1);
    expect(after(done)).toEqual(done.map(({ id, client, objective }) => ({ id, ownerId: client, propId: (objective as { readonly propId: string }).propId })));
  });

  it("is no relic, which is the band's, nobody who was fetched home, nothing for a death, and nothing of a mission there is none of any more", () => {
    const others = missions.filter((mission) => !brings.includes(mission));
    for (const kind of [isRelic, ({ rescue }: MissionDefinition) => rescue, ({ objective }: MissionDefinition) => objective?.type === "kill"]) expect(others.some(kind)).toBe(true);
    expect(after([...others, { id: "gone" }])).toEqual([]);
  });

  it("is nothing before any mission", () => {
    expect(stowedThings(camp, ctx)).toEqual([]);
  });
});
