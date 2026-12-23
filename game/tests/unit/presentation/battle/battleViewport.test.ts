// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { BattleViewport } from "../../../../src/presentation/battle/battleViewport";
import type { BoardStage } from "../../../../src/presentation/battle/boardStage";

const FRAME_SECONDS = 0.5;

function viewportWithTurns(): { viewport: BattleViewport<BoardStage>; turns: number[] } {
  const turns: number[] = [];
  const stage = { pan: () => {}, turn: (radians: number) => turns.push(radians), zoom: () => {}, dispose: () => {} } as unknown as BoardStage;
  const viewport = new BattleViewport(() => ({}) as never, () => stage);
  return { viewport, turns };
}

const key = (viewport: BattleViewport<BoardStage>, type: "keydown" | "keyup", code: string) => viewport.canvas.dispatchEvent(new KeyboardEvent(type, { code }));

describe("the camera's keys", () => {
  it("move the camera while held", () => {
    const { viewport, turns } = viewportWithTurns();
    key(viewport, "keydown", "KeyE");
    viewport.tick(FRAME_SECONDS);
    viewport.tick(FRAME_SECONDS);
    expect(turns.filter((turn) => turn !== 0)).toHaveLength(2);
  });

  it("still move it for one frame when let go before a slow frame came", () => {
    const { viewport, turns } = viewportWithTurns();
    key(viewport, "keydown", "KeyE");
    key(viewport, "keyup", "KeyE");
    viewport.tick(FRAME_SECONDS);
    viewport.tick(FRAME_SECONDS);
    expect(turns.filter((turn) => turn !== 0)).toHaveLength(1);
  });
});
