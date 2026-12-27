import { describe, expect, it } from "vitest";
import type { EndingMoment } from "../../../../../src/presentation/battle/ending/endingTimeline";
import { EndingTimeline, FALL_SECONDS, LYING_SECONDS, TITLE_SECONDS } from "../../../../../src/presentation/battle/ending/endingTimeline";

function ended(won: boolean, hasPlace: boolean) {
  const moments: EndingMoment["type"][] = [];
  return { moments, timeline: new EndingTimeline({ won, hasPlace }, (moment) => moments.push(moment.type)) };
}

describe("the course of a battle's ending", () => {
  it("watches the last fall, then the fallen lying there, then slams the title down, then tells the outcome for as long as the player stays", () => {
    const { moments, timeline } = ended(true, true);
    expect(timeline.stage).toBe("fall");
    timeline.frame(FALL_SECONDS - 0.1);
    expect(timeline.stage).toBe("fall");
    expect(moments).toEqual(["lastFall"]);
    timeline.frame(0.2);
    expect(timeline.stage).toBe("lying");
    timeline.frame(LYING_SECONDS - 0.1);
    expect(timeline.stage).toBe("lying");
    expect(moments).toEqual(["lastFall"]);
    timeline.frame(0.2);
    expect(timeline.stage).toBe("title");
    timeline.frame(TITLE_SECONDS);
    timeline.frame(1000);
    expect(timeline.stage).toBe("told");
    timeline.leave();
    expect(timeline.stage).toBe("leaving");
    expect(moments).toEqual(["lastFall", "victory", "leavingField"]);
  });

  it("goes straight to the title when a side has left the field", () => {
    const { moments, timeline } = ended(false, false);
    expect(timeline.stage).toBe("title");
    expect(moments).toEqual(["defeat"]);
  });

  it("is hurried on one step at a time, never through the fall nor past the outcome", () => {
    const { moments, timeline } = ended(false, true);
    timeline.hurry();
    expect(timeline.stage).toBe("fall");
    timeline.frame(FALL_SECONDS);
    timeline.hurry();
    expect(timeline.stage).toBe("title");
    timeline.frame(TITLE_SECONDS - 0.1);
    expect(timeline.stage).toBe("title");
    timeline.hurry();
    timeline.hurry();
    expect(timeline.stage).toBe("told");
    expect(moments).toEqual(["lastFall", "defeat"]);
  });

  it("can't be left before the outcome is told", () => {
    const { timeline } = ended(true, true);
    timeline.leave();
    expect(timeline.stage).toBe("fall");
  });
});
