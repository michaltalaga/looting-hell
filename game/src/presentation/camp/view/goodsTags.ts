import type { Piece } from "../../ui/piece";
import type { CampStage } from "../stage/campStage";
import "./goodsTags.css";
import type { Overlay } from "./overlay";

/** What is read of what a band brings home: over whoever waits for it, what they wait for and what comes of that, and over each thing as it is sold what it fetches. */
export class GoodsTags {
  private readonly overlay: Overlay;
  private laid: ReadonlySet<Piece> = new Set();

  constructor(overlay: Overlay) {
    this.overlay = overlay;
  }

  /** Whether something else is to be read than was laid over it last. */
  isOutdated({ goodsHome: { seen: { prices, client } } }: CampStage): boolean {
    const now = [...prices, ...(client ? [client] : [])].map(({ tag }) => tag.piece);
    return now.length !== this.laid.size || !now.every((piece) => this.laid.has(piece));
  }

  /** Lays each over its thing where that is now, and nothing else. */
  lay(stage: CampStage): void {
    const { prices, client } = stage.goodsHome.seen;
    const laid = new Set<Piece>();
    for (const { tag, over } of prices) {
      this.overlay.lay(tag.piece, over, 0);
      laid.add(tag.piece);
    }
    const place = client && stage.placeOf(client.villagerId);
    if (client && place) {
      this.overlay.lay(client.tag.piece, place.ground, place.tall, place.wide);
      laid.add(client.tag.piece);
    }
    for (const piece of this.laid) if (!laid.has(piece)) this.overlay.take(piece);
    this.laid = laid;
  }
}
