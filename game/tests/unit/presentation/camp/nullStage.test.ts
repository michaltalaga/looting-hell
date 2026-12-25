// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import { NullStage } from "./nullStage";

it("draws the frames a test asks for and no others, however long it takes", async () => {
  const stage = new NullStage(1200, 800);
  const frame = vi.fn();
  stage.engine.runRenderLoop(frame);
  await stage.draw(3, 100);
  await new Promise((resolve) => setTimeout(resolve, 100));
  expect(frame).toHaveBeenCalledTimes(3);
  stage.engine.dispose();
  await stage.leave();
});
