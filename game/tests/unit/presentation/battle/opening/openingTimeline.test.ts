import { describe, expect, it } from "vitest";
import type { OpeningMoment } from "../../../../../src/presentation/battle/opening/openingTimeline";
import { PATIENCE } from "../../../../../src/presentation/dom/patience";
import { BATTLE_SECONDS, DEPLOYMENT_SECONDS, OpeningTimeline } from "../../../../../src/presentation/battle/opening/openingTimeline";

const STEP = 0.1;

function started() {
  const moments: OpeningMoment["type"][] = [];
  const timeline = new OpeningTimeline((moment) => moments.push(moment.type));
  const play = (seconds: number) => {
    for (let played = 0; played < seconds; played += STEP) timeline.frame(STEP, true);
  };
  return { timeline, moments, play };
}

describe("a battle's opening in time", () => {
  it("waits while the board loads, then tells of the battle, of the deployment, and ends", () => {
    const { timeline, moments, play } = started();
    timeline.frame(PATIENCE - 1, false);
    expect(timeline.stage).toBe("waiting");
    expect(moments).toEqual([]);
    play(STEP);
    expect(timeline.stage).toBe("battle");
    play(BATTLE_SECONDS + STEP);
    expect(timeline.stage).toBe("deployment");
    play(DEPLOYMENT_SECONDS + STEP);
    expect(timeline.stage).toBe("over");
    expect(moments).toEqual(["battleBegins", "deploymentBegins"]);
  });

  it("begins without a board that doesn't get ready, once it was waited for long enough", () => {
    const { timeline } = started();
    timeline.frame(PATIENCE, false);
    expect(timeline.stage).toBe("battle");
  });

  it("isn't rushed through by one long frame", () => {
    const { timeline, play } = started();
    play(STEP);
    timeline.frame(60, true);
    expect(timeline.stage).toBe("battle");
    expect(timeline.seconds).toBeLessThan(BATTLE_SECONDS / 2);
  });

  it("ends at once when skipped, and says so once", () => {
    const { timeline, moments, play } = started();
    play(1);
    timeline.skip();
    timeline.skip();
    expect(timeline.stage).toBe("over");
    play(BATTLE_SECONDS + DEPLOYMENT_SECONDS);
    expect(moments).toEqual(["battleBegins", "openingSkipped"]);
  });

  it("never begins when skipped while the board loads, but waits for the board", () => {
    const { timeline, moments } = started();
    timeline.skip();
    timeline.frame(STEP, false);
    expect(timeline.stage).toBe("waiting");
    timeline.frame(STEP, true);
    expect(timeline.stage).toBe("over");
    expect(moments).toEqual(["openingSkipped"]);
  });
});
