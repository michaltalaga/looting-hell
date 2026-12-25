import { describe, expect, it } from "vitest";
import { applyEvents } from "../../../src/domain/applyEvent";
import type { CampaignStep } from "../../../src/domain/chronicle";
import { stateAfter } from "../../../src/domain/chronicle";
import type { DomainEvent, StateEvent } from "../../../src/domain/events";
import { NOW, newCampaign } from "../support/fixtures";

const opened = newCampaign();
const gold = (amount: number): StateEvent => ({ type: "fundsGained", amount, reason: "grant", subjectId: null });
const steps = (...events: readonly (readonly DomainEvent[])[]): CampaignStep[] => events.map((happened, index) => ({ number: index + 1, at: NOW + index, events: happened }));
const OPEN: DomainEvent = { type: "campaignOpened", campaign: opened };

describe("a campaign's steps", () => {
  it("make the campaign as it stood after any of them", () => {
    const played = steps([OPEN], [gold(1), gold(2)], [gold(4)]);
    expect([1, 2, 3].map((number) => stateAfter(played, number).funds - opened.funds)).toEqual([0, 3, 7]);
    expect(stateAfter(played, 3)).toEqual(applyEvents(opened, [gold(1), gold(2), gold(4)]));
  });

  it("go on from where the campaign went back to, and keep what was played before", () => {
    const played = steps([OPEN], [gold(1)], [gold(2)], [{ type: "wentBack", to: 2 }, gold(10)], [gold(20)], [{ type: "wentBack", to: 3 }], [gold(40)]);
    const gained = (number: number) => stateAfter(played, number).funds - opened.funds;
    expect(gained(4)).toBe(1 + 10);
    expect(gained(5)).toBe(1 + 10 + 20);
    expect(gained(7)).toBe(1 + 2 + 40);
  });

  it("begin again where a campaign was opened anew", () => {
    const later = { ...opened, funds: 7 };
    expect(stateAfter(steps([OPEN], [gold(1)], [{ type: "campaignOpened", campaign: later }], [gold(1)]), 4).funds).toBe(8);
  });

  it("refuse a step they don't have, a beginning that is missing, and going back to what is yet to come", () => {
    expect(() => stateAfter(steps([OPEN]), 2)).toThrow(/no step 2/);
    expect(() => stateAfter(steps([gold(1)]), 1)).toThrow(/no step 0/);
    expect(() => stateAfter(steps([OPEN], [{ type: "wentBack", to: 2 }]), 2)).toThrow(/a later one/);
  });
});
