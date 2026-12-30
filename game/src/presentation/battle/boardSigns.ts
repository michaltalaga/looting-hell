import type { Layer } from "../ui/layer";
import type { Child, PieceOf } from "../ui/piece";
import { line } from "../ui/pieces";
import { Place } from "../ui/place";
import type { BoardStage, Placed } from "./boardStage";
import type { Picture } from "./clearPart";
import { LaidTags } from "../ui/laidTags";
import type { SignPlace } from "./signPlace";
import { signPlace } from "./signPlace";
import { TAG_ORDER } from "./tagOrder";

/** Words over a spot of the board; `shown` changes whenever they are to be made anew. */
export interface PlacedSign extends Placed {
  readonly shown: string;
  readonly label: () => readonly Child[];
  /** What kind of sign it is, which its looks go by. */
  readonly kind: string;
  /** Whether it waits at the picture's edge, pointing there, while its spot is out of sight; else it shows only over it. */
  readonly pointsThere: boolean;
}

/** The signs over spots of the board, such as over what the band came for. */
export class BoardSigns {
  private readonly tags: LaidTags;
  /** Where each of them is now, the last on top. */
  private places: ReadonlyMap<string, Place> = new Map();

  constructor(layer: Pick<Layer, "lay">) {
    this.tags = new LaidTags(layer);
  }

  /** Says each of these over its spot; those that point there do so from the edge of the picture's clear part while the spot is out of sight. */
  show(signs: readonly PlacedSign[], stage: BoardStage, picture: Picture): void {
    const placed = signs.map((sign) => ({ sign, stands: signPlace(sign, stage, picture) })).filter(({ sign, stands }) => sign.pointsThere || "stalk" in stands);
    const places = new Map(placed.map(({ sign: { id } }) => [id, this.places.get(id) ?? new Place()]));
    this.places = places;
    this.tags.show(placed.map(({ sign, stands }, index) => ({
      id: sign.id,
      at: { spot: stands, order: (sign.pointsThere ? TAG_ORDER.goals : TAG_ORDER.finds) + index },
      shown: `${sign.kind} ${sign.shown} ${JSON.stringify(wayOf(stands))}`,
      piece: () => pieceOf(sign, stands, places.get(sign.id)),
    })));
  }

  /** Whose sign is at this spot of the window, by its id; null for none. */
  at(x: number, y: number): string | null {
    const isOver = ({ box }: Place) => box !== null && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
    return [...this.places].findLast(([, place]) => isOver(place))?.[0] ?? null;
  }
}

const pieceOf = ({ id, kind, label }: PlacedSign, stands: SignPlace, place: Place | undefined): PieceOf<"part"> => ({
  ...line({ name: `board-sign ${kind} ${"points" in stands ? "beyond" : ""}`, marks: { testid: kind, fighter: id }, amounts: wayOf(stands) }, ...label()),
  place,
});

/** How long its stalk is, or which way it points, to a hundredth of a radian. */
const wayOf = (stands: SignPlace): Readonly<Record<string, number>> => ("points" in stands ? { points: Math.round(stands.points * 100) / 100 } : { stalk: stands.stalk });
