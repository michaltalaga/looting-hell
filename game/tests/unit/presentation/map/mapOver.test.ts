// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import type { MapScreenModel } from "../../../../src/application/view/mapScreenModel";
import type { Emit } from "../../../../src/application/view/intent";
import { MapOver } from "../../../../src/presentation/dom/map/mapOver";
import type { MapSpreader, Spreading } from "../../../../src/presentation/dom/map/spreadMap";
import { PageSurface } from "../../../../src/presentation/dom/ui/pageSurface";
import { line } from "../../../../src/presentation/ui/pieces";

const BACK = { type: "goTo", phase: "camp" } as const;
const ON = { type: "goTo", phase: "map" } as const;
const MODEL = { heading: "Hell", back: { intent: BACK } } as MapScreenModel;

/** A map that says of itself only what the test has it say. */
interface StandIn {
  readonly element: HTMLElement;
  readonly spreading: Spreading;
  readonly emit: Emit;
  begun: number;
  lookedAt: string;
  /** Has all of it be there. */
  readonly complete: () => Promise<void>;
}

let maps: StandIn[];
let intents: unknown[];
let screen: HTMLElement;
let page: PageSurface;
let over: MapOver;

const spreader: MapSpreader = {
  spread(_, emit, spreading) {
    const whole = Promise.withResolvers<void>();
    const element = document.createElement("div");
    element.innerHTML = '<button data-focus="dot">Dot</button>';
    const map: StandIn = { element, spreading, emit, begun: 0, lookedAt: "somewhere", complete: () => (whole.resolve(), new Promise((resolve) => setTimeout(resolve))) };
    const deepest = `level ${maps.push(map)}`;
    return { element, isWhole: whole.promise, begin: () => (map.begun += 1), lookAt: (id) => (map.lookedAt = id ?? ""), shown: () => ({ lookedAt: map.lookedAt, deepest }) };
  },
};
const spread = (): StandIn => {
  over.spread(MODEL, (intent) => intents.push(intent), () => line({}));
  page.show(over.piece);
  return maps.at(-1) as StandIn;
};
const lying = () => maps.filter(({ element }) => element.isConnected);
const dot = ({ element }: StandIn) => element.querySelector("button") as HTMLElement;
const isSeen = ({ element }: StandIn) => element.isConnected && !element.classList.contains("getting-ready");

beforeEach(() => {
  [maps, intents] = [[], []];
  document.body.innerHTML = "<section></section>";
  screen = document.body.firstElementChild as HTMLElement;
  page = new PageSurface(screen);
  over = new MapOver(spreader);
});

describe("the map of hell over the camp", () => {
  it("lies there from the first, and has what moves on it begin once all of it is there", async () => {
    const first = spread();
    expect(isSeen(first)).toBe(true);
    expect(first.begun).toBe(0);
    await first.complete();
    expect(first.begun).toBe(1);
  });

  it("stays as it was seen last until all of the next is there, which then lies in its place", async () => {
    const first = spread();
    await first.complete();
    const next = spread();
    expect([isSeen(first), isSeen(next), next.begun]).toEqual([true, false, 0]);
    expect(first.element.previousElementSibling, "right under the first").toBe(next.element);
    await next.complete();
    expect([isSeen(first), isSeen(next), next.begun]).toEqual([false, true, 1]);
  });

  it("drops a next one that never came to be seen for the one after, which goes on from what the player saw and looks at", async () => {
    const first = spread();
    await first.complete();
    const skipped = spread();
    first.lookedAt = "elsewhere";
    const last = spread();
    expect(lying()).toEqual([first, last]);
    expect(last.spreading.before).toEqual({ lookedAt: "elsewhere", deepest: "level 1" });
    await skipped.complete();
    expect([isSeen(first), skipped.begun]).toEqual([true, 0]);
    first.lookedAt = "elsewhere again";
    await last.complete();
    expect(lying()).toEqual([last]);
    expect(last.lookedAt).toBe("elsewhere again");
  });

  it("does nothing any more for a click on the one that is only there until the next is", async () => {
    const first = spread();
    await first.complete();
    first.emit(ON);
    const next = spread();
    first.emit(ON);
    expect(intents).toEqual([ON]);
    await next.complete();
    next.emit(ON);
    expect(intents).toEqual([ON, ON]);
  });

  it("gives the keyboard to the same thing on the next one, and never lets go of it meanwhile", async () => {
    const first = spread();
    await first.complete();
    dot(first).focus();
    const next = spread();
    await Promise.resolve();
    expect(screen.contains(document.activeElement)).toBe(true);
    await next.complete();
    expect(document.activeElement).toBe(dot(next));
  });

  it("leaves nothing behind as it is closed, whatever was on its way, and is taken out anew after that", async () => {
    const first = spread();
    await first.complete();
    const next = spread();
    over.close();
    page.show(over.piece);
    await next.complete();
    expect([lying(), next.begun, over.isOpen]).toEqual([[], 0, false]);
    over.goBack();
    expect(intents).toEqual([]);
    expect(spread().spreading.before).toBeNull();
  });
});
