// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Sight } from "../../../../../src/presentation/battle/boardSight";
import { HIGHEST_PITCH, LEAST_HIGH, LOWEST_PITCH, mostHigh } from "../../../../../src/presentation/battle/boardSight";
import type { BoardStage } from "../../../../../src/presentation/battle/boardStage";
import type { BattleOutcome } from "../../../../../src/presentation/battle/ending/battleEnding";
import { BattleEnding } from "../../../../../src/presentation/battle/ending/battleEnding";
import { DRAWING_BACK_SECONDS } from "../../../../../src/presentation/battle/ending/endingFlight";
import { FALL_SECONDS, LEAVING_SECONDS, LYING_SECONDS, TITLE_SECONDS } from "../../../../../src/presentation/battle/ending/endingTimeline";
import { PageSurface } from "../../../../../src/presentation/dom/ui/pageSurface";
import { openingOnBand } from "../../../../../src/presentation/battle/tactics/openingView";
import { shownBoard } from "../../../support/battleShown";
import { shows } from "../../../support/inPicture";
import { stillAsh } from "../../../support/stillAsh";

const board = shownBoard();
/** Where the player was looking from as the last blow landed: turned right round, and then some. */
const watched: Sight = { ...openingOnBand(1280, 800)(board), yaw: 7 };
const decidedAt = { at: { x: 5, z: 9 } };
const ASPECT = 1.6;
const STEP = 0.05;

let screen: HTMLElement;
let page: PageSurface;
let stage: { sight: Sight; lookFrom: (to: Sight) => void };
let seen: Sight[];
let ending: BattleEnding;

function end(outcome: BattleOutcome, still = false): void {
  ending = new BattleEnding({ ...stillAsh(), still }, outcome, () => show());
  show();
}

/** Shows it as the battle's screen does. */
const show = () => page.show(ending.piece);

/** Plays the ending on for so long, timers and frames together. */
function play(seconds: number): void {
  for (let played = 0; played < seconds; played += STEP) {
    ending.frame(STEP, stage as unknown as BoardStage, board, ASPECT);
    show();
    vi.advanceTimersByTime(STEP * 1000);
  }
}

const splash = () => screen.querySelector<HTMLElement>('[data-testid="battle-ending"]') as HTMLElement;
const title = () => splash().querySelector(".splash-title.shown");
const pressAKey = () => {
  const event = new KeyboardEvent("keydown", { key: "a", bubbles: true, cancelable: true });
  screen.dispatchEvent(event);
  return event;
};

beforeEach(() => {
  vi.useFakeTimers();
  screen = document.body.appendChild(document.createElement("div"));
  page = new PageSurface(screen);
  seen = [];
  stage = {
    sight: watched,
    lookFrom(to) {
      this.sight = to;
      seen.push(to);
    },
  };
});

afterEach(() => {
  ending.dispose();
  page.remove();
  screen.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("a battle's ending", () => {
  it("closes in on the last fall and rests on it before a word is said, then draws back over the whole field under the title", () => {
    end({ won: true, decidedAt });
    play(FALL_SECONDS + 2 * STEP);
    const close = stage.sight;
    play(LYING_SECONDS - 4 * STEP);
    expect(title()).toBeNull();
    expect(stage.sight).toBe(close);
    expect(stage.sight.aim.x).toBeCloseTo(decidedAt.at.x, 1);
    expect(stage.sight.aim.z).toBeCloseTo(decidedAt.at.z, 1);
    expect(stage.sight.metresHigh).toBeLessThan(watched.metresHigh);
    play(1);
    expect(title()?.textContent).toBe("Victory");
    play(DRAWING_BACK_SECONDS);
    for (const x of [0, board.width]) for (const z of [0, board.depth]) expect(shows(stage.sight, { x, z }, ASPECT)).toBe(true);
    expect(ending.stage).toBe("told");
  });

  it("never moves the camera by a jump, nor out of what every look can show", () => {
    end({ won: false, decidedAt });
    play(FALL_SECONDS + STEP);
    splash().dispatchEvent(new Event("pointerdown"));
    play(TITLE_SECONDS + DRAWING_BACK_SECONDS);
    let before = watched;
    for (const now of seen) {
      expect(Math.abs(now.yaw - before.yaw)).toBeLessThan(0.1);
      expect(Math.hypot(now.aim.x - before.aim.x, now.aim.z - before.aim.z)).toBeLessThan(1.5);
      expect(Math.abs(Math.log(now.metresHigh / before.metresHigh))).toBeLessThan(0.15);
      expect(now.pitch).toBeGreaterThan(LOWEST_PITCH);
      expect(now.pitch).toBeLessThan(HIGHEST_PITCH);
      expect(now.metresHigh).toBeGreaterThanOrEqual(LEAST_HIGH);
      expect(now.metresHigh).toBeLessThanOrEqual(mostHigh(board));
      before = now;
    }
  });

  it("shows the defeat at once when the player has left the field", () => {
    end({ won: false, decidedAt: null });
    play(1);
    expect(title()?.textContent).toBe("Defeat");
  });

  it("keeps clicks and keys from the battle until the outcome is told, then hands the field and the camera over", () => {
    end({ won: true, decidedAt });
    play(STEP);
    expect(pressAKey().defaultPrevented).toBe(true);
    play(STEP);
    expect(ending.stage).toBe("fall");
    play(FALL_SECONDS);
    expect(pressAKey().defaultPrevented).toBe(true);
    play(STEP);
    expect(ending.stage).toBe("title");
    splash().dispatchEvent(new Event("pointerdown"));
    play(DRAWING_BACK_SECONDS + 2 * STEP);
    expect(ending.stage).toBe("told");
    expect(pressAKey().defaultPrevented).toBe(false);
    const moved = { ...watched, yaw: 1 };
    stage.sight = moved;
    play(1);
    expect(stage.sight).toBe(moved);
  });

  it("goes dark before the player is gone, once however often they ask", () => {
    const gone = vi.fn();
    end({ won: true, decidedAt: null });
    ending.leave(gone);
    vi.advanceTimersByTime(LEAVING_SECONDS * 1000);
    expect(gone).not.toHaveBeenCalled();
    play(TITLE_SECONDS + STEP);
    ending.leave(gone);
    ending.leave(gone);
    expect(splash().querySelectorAll(".splash-dark.gone")).toHaveLength(0);
    expect(gone).not.toHaveBeenCalled();
    vi.advanceTimersByTime(LEAVING_SECONDS * 1000);
    expect(gone).toHaveBeenCalledTimes(1);
  });

  it("leaves the camera alone for a player who asked for less motion", () => {
    end({ won: true, decidedAt }, true);
    play(FALL_SECONDS + LYING_SECONDS + TITLE_SECONDS + 1);
    expect(seen).toEqual([]);
    expect(title()?.textContent).toBe("Victory");
  });
});
