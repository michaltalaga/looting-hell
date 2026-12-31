import { describe, expect, it, vi } from "vitest";
import { oneAfterAnother, type Work } from "../../../../src/presentation/dom/map/drawn/work";

function work(takes: number) {
  const finish = vi.fn<() => void>();
  return { takes, spotAt: () => null, finish } satisfies Work;
}

describe("oneAfterAnother", () => {
  it("finishes the work that one long frame passed over, and only that", () => {
    const [first, second, third] = [work(1), work(1), work(1)];
    oneAfterAnother([first, second, third]).spotAt(2.5);
    expect(first.finish).toHaveBeenCalledOnce();
    expect(second.finish).toHaveBeenCalledOnce();
    expect(third.finish).not.toHaveBeenCalled();
  });
});
