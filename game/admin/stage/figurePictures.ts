import { retireEngine } from "../../src/presentation/battle/babylon/retireEngine.ts";
import type { StudioCanvas, StudioCanvasFactory } from "../../src/presentation/battle/babylon/studioCanvas.ts";
import type { Figure, ModelLoader } from "./figure.ts";
import { ModelStage } from "./modelStage.ts";
import type { StageLookFactory } from "./stageLook.ts";

/** How wide and high a picture is, in points. */
const SIZE = 320;

/**
 * Takes pictures of figures as the stage shows them. Each is taken once and kept; they are taken one at a time, on one
 * stage that is put away when no more are asked for, so a page with no picture to take has none.
 */
export class FigurePictures {
  private readonly makeCanvas: StudioCanvasFactory;
  private readonly load: ModelLoader;
  private readonly look: StageLookFactory;
  private readonly taken = new Map<string, Promise<string | null>>();
  private last: Promise<unknown> = Promise.resolve();
  private waiting = 0;
  private studio: { readonly stage: ModelStage; readonly canvas: StudioCanvas } | null = null;

  constructor(makeCanvas: StudioCanvasFactory, load: ModelLoader, look: StageLookFactory) {
    this.makeCanvas = makeCanvas;
    this.load = load;
    this.look = look;
  }

  /** The address of a figure's picture; null where its model can't be read, or nothing can be drawn here. */
  of(figure: Figure): Promise<string | null> {
    const key = JSON.stringify(figure);
    const kept = this.taken.get(key);
    if (kept) return kept;
    this.waiting += 1;
    const taken = this.last.then(() => this.take(figure)).catch(() => null).finally(() => this.done());
    this.taken.set(key, taken);
    this.last = taken;
    return taken;
  }

  private async take(figure: Figure): Promise<string | null> {
    this.studio ??= this.open();
    const { stage, canvas } = this.studio;
    const problems = await stage.show([figure]);
    if (problems.length > 0) return null;
    await stage.ready();
    stage.resetView();
    stage.render();
    return canvas.picture();
  }

  private open(): NonNullable<FigurePictures["studio"]> {
    const canvas = this.makeCanvas(SIZE, SIZE);
    return { canvas, stage: new ModelStage(canvas.engine, this.load, this.look) };
  }

  private done(): void {
    this.waiting -= 1;
    const { studio } = this;
    if (this.waiting > 0 || !studio) return;
    this.studio = null;
    retireEngine(studio.canvas.engine, () => studio.stage.dispose());
  }
}
