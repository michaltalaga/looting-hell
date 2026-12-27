import type { PixelFigures, PixelModel } from "../../../admin/lootingHell/looks/pixelFigures.ts";
import type { Outfit } from "../../../admin/lootingHell/wardrobe/outfit.ts";

/** Dressed figures' models for pixel art, as a test says they stand: there for every figure until it says otherwise. */
export class FakePixelFigures implements PixelFigures {
  /** The figures whose models were asked for. */
  readonly asked: string[] = [];
  stands: (figureId: string, outfit: Outfit) => PixelModel = (figureId) => ({ model: `/models/trial/dressed/sculpted/${figureId}.glb` });
  private readonly listeners = new Set<() => void>();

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
