import { describe, expect, it } from "vitest";
import { normalOf } from "../../../../admin/lootingHell/uiKit/kitStep.ts";
import { blankPicture, drawn } from "../../../../admin/lootingHell/uiKit/picture.ts";
import { FIND_STEP, pieceBox } from "../../../../admin/lootingHell/uiKit/steps/findStep.ts";
import { FRAME, workOf } from "./support.ts";

const GROUND = [110, 110, 110, 255] as const;
/** A grey ground with a thin white line along its edge, as AI draws them, and a piece drawn smaller than asked. */
const drawing = drawn(300, 240, (x, y) => {
  if (x < 2 || y < 2 || x > 297 || y > 237) return [255, 255, 255, 255];
  if (x >= 60 && x < 210 && y >= 30 && y < 180) return x < 80 || x >= 190 || y < 50 || y >= 160 ? [90, 60, 30, 255] : [220, 220, 220, 255];
  return GROUND;
});

describe("finding the piece in AI's drawing", () => {
  it("is the box of what stands out from the ground, ignoring a line along the edge", () => {
    expect(pieceBox(drawing)).toEqual({ x: 60, y: 30, width: 150, height: 150 });
  });

  it("crops the drawing to that box", async () => {
    const found = normalOf(await FIND_STEP.run(workOf(FRAME, drawing), () => undefined));
    expect([found.width, found.height]).toEqual([150, 150]);
  });

  it("keeps a drawing whole when it is all ground or has no ground round the piece, and says so", async () => {
    expect(pieceBox(blankPicture(40, 40, [110, 110, 110, 255]))).toBeNull();
    const busy = drawn(40, 40, (x, y) => ((x + y) % 2 === 0 ? [0, 0, 0, 255] : [255, 255, 255, 255]));
    expect(pieceBox(busy)).toBeNull();
    const lines: string[] = [];
    const work = workOf(FRAME, busy);
    expect(await FIND_STEP.run(work, (line) => lines.push(line))).toBe(work);
    expect(lines).toHaveLength(1);
  });
});
