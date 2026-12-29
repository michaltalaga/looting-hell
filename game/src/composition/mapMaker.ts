import type { SoundPlayer } from "../application/view/soundPlayer";
import { keepsTime, neverJumps } from "../presentation/camp/framePace";
import { isAutomated } from "../presentation/dom/automatedBrowser";
import type { PaintTools } from "../presentation/dom/board/sheetDrawing";
import type { FoldTools } from "../presentation/dom/map/folded/foldedMap";
import type { MapHand } from "../presentation/dom/map/mapHand";
import { PenAndBrush } from "../presentation/dom/map/drawn/penAndBrush";
import { prefersStillness } from "../presentation/dom/prefersStillness";

/** What unfolds the map of hell, and whoever draws and paints each level on it, as the band opens the way there. */
export function mapMaker(window: Window, tools: PaintTools, sounds: Pick<SoundPlayer, "play">): [FoldTools, MapHand] {
  const heard = (name: Parameters<typeof sounds.play>[0]) => () => sounds.play(name);
  const moving = {
    ...tools,
    nextFrame: (callback: (now: number) => void) => void window.requestAnimationFrame(callback),
    pace: isAutomated(window.navigator) ? keepsTime : neverJumps,
    isStill: () => prefersStillness(window),
  };
  return [
    { ...moving, sounds: { wax: heard("wax-breaks"), skin: heard("skin-lands") } },
    new PenAndBrush({ ...moving, sounds: { pen: heard("quill"), brush: heard("brush") } }),
  ];
}
