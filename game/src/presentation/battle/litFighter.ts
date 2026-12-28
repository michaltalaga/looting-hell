import type { Spot } from "../space/spot";
import type { Covering, Layer } from "../ui/layer";
import type { Piece } from "../ui/piece";
import { box } from "../ui/pieces";

/** How strong its light is: fighters are small in the picture and stand in dark places, so stronger than the camp's. */
const LIGHT = 1.4;

/** The light on whoever is pointed at, right over the board. */
export class LitFighter {
  private readonly covering: Covering;
  private shown = "";

  constructor(layer: Pick<Layer, "cover">) {
    this.covering = layer.cover(lightIn(null));
  }

  /** Lights up what lies between these spots in this colour; nothing for none. */
  show(spots: readonly Spot[], colour: string): void {
    const now = spots.length > 0 ? colour : null;
    if (`${now}` !== this.shown) this.covering.show(lightIn(now));
    this.shown = `${now}`;
    this.covering.over(spots, LIGHT, 0);
  }
}

const lightIn = (colour: string | null): Piece => box({ name: `covering ${colour === null ? "" : "pointed"}`, unread: true, marks: { testid: "lit-fighter" }, ...(colour !== null && { colours: { glow: colour } }) });
