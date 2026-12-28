// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { elementOf } from "../../../../../src/presentation/dom/ui/pageSurface";
import type { Picture, PictureRoom, PictureSize } from "../../../../../src/presentation/ui/piece";
import { mark, picture } from "../../../../../src/presentation/ui/pieces";

/** What a slot's place on the page tells it when its size changes. */
let resized: (() => void)[] = [];

/** A place for a picture taken so, with something to stand in for it. */
const slotFor = (take: Picture["take"]) => elementOf(picture({ name: "tile", of: [], take, standIn: mark({ name: "stand-in" }) }));
/** Puts a slot on the page, in a place of this size. */
function placed(slot: HTMLElement, width: number, height: number): void {
  document.body.append(slot);
  Object.defineProperties(slot, { clientWidth: { value: width, configurable: true }, clientHeight: { value: height, configurable: true } });
  for (const tell of resized) tell();
}
const shown = (slot: HTMLElement) => slot.querySelector("img")?.getAttribute("src") ?? null;

beforeEach(() => {
  vi.useFakeTimers();
  resized = [];
  vi.stubGlobal(
    "ResizeObserver",
    class {
      private readonly tell: () => void;
      constructor(tell: () => void) {
        this.tell = tell;
      }
      observe(): void {
        // It tells the size there is as soon as it looks.
        resized.push(this.tell);
        this.tell();
      }
      disconnect(): void {
        resized = resized.filter((tell) => tell !== this.tell);
      }
    },
  );
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("a place for a picture", () => {
  it("waits, wanted while it is on the page, then shows the picture, or what stands in for one that can't be taken", async () => {
    let room: PictureRoom | null = null;
    const slot = slotFor((asked) => {
      room = asked;
      return Promise.resolve("tent.png");
    });
    expect(slot.classList.contains("picture-pending")).toBe(true);
    expect((room as PictureRoom | null)?.isWanted()).toBe(false);
    document.body.append(slot);
    expect((room as PictureRoom | null)?.isWanted()).toBe(true);
    await vi.runAllTimersAsync();
    expect([shown(slot), slot.classList.contains("picture-pending")]).toEqual(["tent.png", false]);
    const without = slotFor(() => Promise.resolve(null));
    await vi.runAllTimersAsync();
    expect(without.querySelector(".stand-in")).not.toBeNull();
    // Neither asked how large its place is, so neither is ever taken again.
    expect(resized).toEqual([]);
  });

  it("has a picture made to fit it taken again once it rests at another size, showing the old one until then", async () => {
    const taken: string[] = [];
    const slot = slotFor(async (room) => {
      const { width, height } = await room.laidOut();
      taken.push(`${width}x${height}`);
      return taken.length === 3 ? null : `${width}x${height}.png`;
    });
    await vi.runAllTimersAsync();
    expect(taken).toEqual([]);
    placed(slot, 120, 80);
    await vi.runAllTimersAsync();
    expect(shown(slot)).toBe("120x80.png");
    // Hidden, or dragged through sizes on the way back to its own, it keeps its picture.
    placed(slot, 0, 0);
    await vi.runAllTimersAsync();
    placed(slot, 130, 80);
    placed(slot, 120, 80);
    await vi.runAllTimersAsync();
    expect(taken).toEqual(["120x80"]);
    placed(slot, 90, 60);
    expect(shown(slot)).toBe("120x80.png");
    await vi.runAllTimersAsync();
    expect(shown(slot)).toBe("90x60.png");
    // One that can't be taken leaves the last.
    placed(slot, 60, 40);
    await vi.runAllTimersAsync();
    expect([taken.at(-1), shown(slot)]).toEqual(["60x40", "90x60.png"]);
  });

  it("shows a picture there is already in the very frame it is put on the page, and waits with any other until what is round it has settled", async () => {
    const isThere = ({ width }: PictureSize) => width === 120;
    const fitted = () => slotFor(async (room) => `${(await room.laidOut(isThere)).width}.png`);
    const [known, unknown] = [fitted(), fitted()];
    placed(known, 120, 80);
    await vi.advanceTimersByTimeAsync(0);
    expect(shown(known)).toBe("120.png");
    placed(unknown, 90, 80);
    await vi.advanceTimersByTimeAsync(0);
    expect(shown(unknown)).toBeNull();
    await vi.runAllTimersAsync();
    expect(shown(unknown)).toBe("90.png");
  });

  it("says how large it is now, and that it can't be seen while it is hidden", () => {
    let room: PictureRoom | null = null;
    const slot = slotFor((asked) => {
      room = asked;
      return Promise.resolve(null);
    });
    const sizeNow = () => (room as PictureRoom | null)?.sizeNow();
    expect(sizeNow()).toBeNull();
    placed(slot, 120, 80);
    expect(sizeNow()).toEqual({ width: 120, height: 80 });
  });
});
