// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Sight } from "../../../../../src/presentation/battle/boardSight";
import type { BoardStage } from "../../../../../src/presentation/battle/boardStage";
import { BattleOpening } from "../../../../../src/presentation/battle/opening/battleOpening";
import { LANDED } from "../../../../../src/presentation/battle/opening/openingFlight";
import type { OpeningMoment } from "../../../../../src/presentation/battle/opening/openingTimeline";
import { FIELD_SECONDS } from "../../../../../src/presentation/battle/opening/openingTimeline";
import { PageSurface } from "../../../../../src/presentation/dom/ui/pageSurface";
import { openingOnBand } from "../../../../../src/presentation/battle/tactics/openingView";
import { shownBoard } from "../../../support/battleShown";
import { stillAsh } from "../../../support/stillAsh";

const board = shownBoard();
const landing = openingOnBand(1280, 800)(board);
const ASPECT = 1.6;
const STEP = 0.1;

/** A stage that only remembers how it is looked at. */
function stageSeeing(sight: Sight) {
  const stage = { isReady: false, sight, lookFrom: (to: Sight) => (stage.sight = to) };
  return stage;
}

let screen: HTMLElement;
let page: PageSurface;
let stage: ReturnType<typeof stageSeeing>;
let moments: OpeningMoment["type"][];
let opening: BattleOpening;

function open(still = false, premise?: string): void {
  opening = new BattleOpening({ place: "Rob the toll-gate", ...(premise ? { premise } : {}), ...stillAsh(), still, announce: (moment) => moments.push(moment.type) }, () => show());
  show();
}

/** Shows it as the battle's screen does. */
const show = () => page.show(opening.piece);

/** Plays the opening on for so long, timers and frames together. */
function play(seconds: number): void {
  for (let played = 0; played < seconds; played += STEP) {
    opening.frame(STEP, stage as unknown as BoardStage, board, ASPECT);
    show();
    vi.advanceTimersByTime(STEP * 1000);
  }
}

const splash = () => screen.querySelector<HTMLElement>('[data-testid="battle-opening"]') as HTMLElement;
const press = (key: string, more: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...more });
  screen.dispatchEvent(event);
  return event;
};

beforeEach(() => {
  vi.useFakeTimers();
  screen = document.body.appendChild(document.createElement("div"));
  page = new PageSurface(screen);
  stage = stageSeeing(landing);
  moments = [];
});

afterEach(() => {
  opening.dispose();
  page.remove();
  screen.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("a battle's opening", () => {
  it("holds the camera over the whole field while the board loads, flies it on from there, and lands it where it was", () => {
    open();
    play(STEP);
    const start = stage.sight;
    expect(start.metresHigh).toBeGreaterThan(landing.metresHigh);
    play(1);
    expect(stage.sight).toEqual(start);
    expect(splash().dataset["stage"]).toBe("waiting");
    stage.isReady = true;
    play(1);
    expect(splash().dataset["stage"]).toBe("field");
    expect(stage.sight.yaw).toBeGreaterThan(start.yaw);
    play(FIELD_SECONDS);
    expect(splash().dataset["stage"]).toBe("landing");
    play(LANDED);
    expect(opening.stage).toBe("over");
    expect(stage.sight).toEqual(landing);
    expect(opening.isGone).toBe(true);
    expect(moments).toEqual(["battleOpens", "bandComesIn"]);
  });

  it("tells why things are there as they are, in the dark as the board loads and over the field, for long enough to read it", () => {
    const told = "Whoever comes out pays twice.";
    open(false, told);
    play(1);
    expect(splash().textContent).toContain(told);
    stage.isReady = true;
    play(FIELD_SECONDS + 1);
    expect(splash().dataset["stage"]).toBe("field");
    expect(splash().querySelector('[data-testid="battle-premise"]')?.textContent).toBe(told);
    opening.dispose();
    open();
    play(1);
    expect(splash().querySelector('[data-testid="battle-premise"]')).toBeNull();
  });

  it("lands the camera and lets it go as soon as it is skipped, by a click or by a key", () => {
    for (const skip of [() => splash().dispatchEvent(new Event("pointerdown")), () => press("a")]) {
      stage = stageSeeing(landing);
      stage.isReady = true;
      moments = [];
      open();
      play(1);
      skip();
      play(STEP);
      expect(opening.stage).toBe("over");
      expect(stage.sight).toEqual(landing);
      expect(moments).toEqual(["battleOpens", "openingSkipped"]);
      const moved = { ...landing, yaw: 1 };
      stage.lookFrom(moved);
      play(STEP);
      expect(stage.sight).toBe(moved);
      opening.dispose();
    }
  });

  it("keeps keys from the battle until it is over, and then no longer", () => {
    const heard = vi.fn();
    screen.addEventListener("keydown", heard);
    stage.isReady = true;
    open();
    play(1);
    expect(press("Enter").defaultPrevented).toBe(true);
    expect(heard).not.toHaveBeenCalled();
    play(STEP);
    expect(press("Enter").defaultPrevented).toBe(false);
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it("isn't skipped by a key that only goes with others", () => {
    stage.isReady = true;
    open();
    play(1);
    press("Shift");
    press("r", { ctrlKey: true });
    play(STEP);
    expect(opening.stage).toBe("field");
  });

  it("slams the name of the place down as the field shows, where it stays up as the camera lands; no slam for a player who asked for less motion, whose camera only cuts", () => {
    open();
    stage.isReady = true;
    play(1);
    const title = splash().querySelector('[data-title="place"]');
    expect(title?.textContent).toBe("Rob the toll-gate");
    expect(splash().querySelectorAll(".landed[data-title]")).toHaveLength(1);
    play(FIELD_SECONDS);
    expect(splash().dataset["stage"]).toBe("landing");
    expect(title?.classList.contains("landed")).toBe(true);
    opening.dispose();

    stage = stageSeeing(landing);
    stage.isReady = true;
    open(true);
    play(STEP);
    const whole = stage.sight;
    play(1);
    expect(stage.sight).toEqual(whole);
    expect(splash().querySelectorAll(".landed")).toHaveLength(0);
    play(FIELD_SECONDS);
    expect(stage.sight).toEqual(landing);
  });
});
