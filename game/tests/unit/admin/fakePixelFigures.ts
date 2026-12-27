import type { PixelFigures, PixelModel, PixelModels } from "../../../admin/lootingHell/looks/pixelFigures.ts";
import type { Outfit } from "../../../admin/lootingHell/wardrobe/outfit.ts";

/** Dressed figures' models for pixel art, as a test says they stand: there for every figure until it says otherwise. */
export class FakePixelFigures implements PixelFigures {
  /** The figures whose models were asked for. */
  readonly asked: string[] = [];
  stands: (figureId: string, outfit: Outfit) => PixelModel;
  readonly held: string;
  private readonly listeners = new Set<() => void>();

  /** `folder` is where the game has its models. */
  constructor(folder = "sculpted") {
    this.held = `/models/trial/dressed/${folder}/held/`;
    this.stands = (figureId) => ({ model: `/models/trial/dressed/${folder}/${figureId}.glb` });
  }

  modelOf(figureId: string, outfit: Outfit): PixelModel {
    this.asked.push(figureId);
    return this.stands(figureId, outfit);
  }

  onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  changed(): void {
    for (const listener of this.listeners) listener();
  }

  get listening(): number {
    return this.listeners.size;
  }
}

/** The same for each manner that figures are sculpted for pixel art in. */
export const fakePixelModels = (): PixelModels<FakePixelFigures> => ({ pixel: new FakePixelFigures(), clear: new FakePixelFigures("clear") });
