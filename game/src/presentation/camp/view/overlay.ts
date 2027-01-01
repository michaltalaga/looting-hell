import { shareOf } from "../../../domain/shares";
import type { Eye } from "../../space/eye";
import { lookOf, seenBy } from "../../space/eye";
import type { Spot } from "../../space/spot";
import { Vector3 } from "../../space/vector3";
import type { Spoken } from "../../speech/speech";
import type { HeadSeen } from "../../speech/wordsOver";
import { WordsOver } from "../../speech/wordsOver";
import type { Covering, LaidAt, LaidPiece, Layer } from "../../ui/layer";
import type { Taking } from "../../ui/oneOverAnother";
import { oneOverAnother } from "../../ui/oneOverAnother";
import type { Piece } from "../../ui/piece";

/** A piece laid over the 3D picture where the thing it stands for is seen. */
interface Laid {
  readonly piece: LaidPiece;
  /** The foot of what it covers, or the spot it hangs over. */
  readonly foot: Vector3;
  /** How tall what it covers is, in metres; 0 for a plate that hangs over its spot in its own size. */
  readonly tall: number;
  /** How wide it is, as a share of its height. */
  readonly wide: number;
  /** Whether it goes up out of the way of others that hang before it. */
  readonly givesWay: boolean;
  /** For a sign, which way it points; it is shown only while what it stands for is off that side. */
  readonly sign: SignSide | null;
}

/** The edge of the picture from which a sign points the way to something off that side. */
export type SignSide = "left" | "right";

/** A piece that covers all of a thing in the picture, whatever its shape. */
interface Covered {
  readonly piece: Covering;
  /** The points of the thing furthest out. */
  readonly points: readonly Vector3[];
  /** Those of what alone lights up of it; null for all of it. */
  readonly lit: readonly Vector3[] | null;
  /** What covers the thing that this one is a part of; null for none. */
  readonly whole: Piece | null;
  readonly middle: Vector3;
}

/** Finds those who say something in a view. */
export interface Speakers {
  /** Right over somebody's head; null while they aren't drawn. */
  readonly headOf: (id: string) => Vector3 | null;
  /** What is laid over them with their name on it, for as long as that is read there: their words stand over it. */
  readonly nameOver: (id: string) => Piece | null;
}

/** Nobody says anything. */
const SILENCE: { readonly spoken: readonly Spoken[]; readonly by: Speakers } = { spoken: [], by: { headOf: () => null, nameOver: () => null } };

/** A figure is this much of its height wide: arms, and what they hold. */
const WIDE = 0.62;
/** A button for a figure far off is never smaller than this, in pixels. */
const SMALLEST = { width: 22, height: 30 } as const;
/** A sign at the picture's edge hangs this far down it, as a share of its height: over the bare ground nearest the viewer, clear of the buildings. */
const SIGNS_DOWN = 0.9;
/** Nothing is so wide that any of it is in the picture while its middle is this far off its side, as a share of the picture's width. */
const FAR_OFF = 1;
/** What is pointed at is lit with all of its light from the first of these on, in metres, and with no less than this share of it from the second: a strong light would hide what the viewer went up to see. */
const LIT = { far: 12, near: 5, least: 0.25 } as const;
/** Of two things of a kind the nearer one is on top: from this, their distance from the viewer is taken, in metres. A sign at the picture's edge lies over every button. */
const ON_TOP = { signs: 1500, buttons: 1000, coverings: 500 } as const;
/** So many layers to a metre, or two who stand close, one behind the other, would share one and the one behind might get the clicks meant for the one before. */
const LAYERS = 100;

/** Keeps pieces over what they stand for, and what covers a whole thing over it, as the viewer moves, the nearer ones on top. */
export class Overlay {
  private readonly layer: Layer;
  private readonly laid = new Map<Piece, Laid>();
  private readonly covered = new Map<Piece, Covered>();
  private readonly words: WordsOver;
  private said = SILENCE;

  constructor(layer: Layer) {
    this.layer = layer;
    this.words = new WordsOver(layer);
  }

  /** Lights up everything that lights up when it is pointed at, or leaves off. */
  lightAll(isLit: boolean): void {
    this.layer.lightAll(isLit);
  }

  lay(piece: Piece, foot: Vector3, tall: number, wide: number = WIDE): void {
    this.laid.set(piece, { piece: this.laid.get(piece)?.piece ?? this.layer.lay(piece), foot, tall, wide, givesWay: false, sign: null });
  }

  /** Hangs a plate over a spot, in its own size: where others hang right before it, it goes up over those, so that all of them can be read. */
  hang(piece: Piece, spot: Vector3): void {
    this.laid.set(piece, { piece: this.laid.get(piece)?.piece ?? this.layer.lay(piece), foot: spot, tall: 0, wide: WIDE, givesWay: true, sign: null });
  }

  /** Hangs a sign at an edge of the picture, which points the way to a place while that is off that side; null for a place that isn't there. */
  point(piece: Piece, foot: Vector3 | null, sign: SignSide): void {
    if (!foot) return this.take(piece);
    this.laid.set(piece, { piece: this.laid.get(piece)?.piece ?? this.layer.lay(piece), foot, tall: 0, wide: WIDE, givesWay: false, sign });
  }

  /** Has a piece cover all of a thing in the picture, under everything that is laid. `lit`: the points of what alone lights up of it, where that isn't all. `whole`: what covers the thing that this one is a part of, which it always lies over. */
  cover(piece: Piece, points: readonly Vector3[], lit: readonly Vector3[] | null = null, whole: Piece | null = null): void {
    const before = this.covered.get(piece);
    if (before?.points === points && before.lit === lit && before.whole === whole) return;
    this.covered.set(piece, { piece: before?.piece ?? this.layer.cover(piece), points, lit, whole, middle: Vector3.Middle(points) });
  }

  /** Has this written over the heads of those who say it, wherever they are, and nothing else that was said. */
  say(spoken: readonly Spoken[], by: Speakers): void {
    this.said = { spoken, by };
  }

  take(piece: Piece): void {
    this.laid.get(piece)?.piece.take();
    this.covered.get(piece)?.piece.take();
    this.laid.delete(piece);
    this.covered.delete(piece);
  }

  /** Takes away all of it, as the picture goes. */
  clear(): void {
    for (const piece of [...this.laid.keys(), ...this.covered.keys()]) this.take(piece);
  }

  /** Lays every piece where its thing is now seen, in the size it is seen in. */
  arrange(eye: Eye, width: number, height: number): void {
    const seen = seenBy(lookOf(eye), width, height);
    const sizeSeen = ({ foot, tall, wide }: Laid, at: Spot) => sizeOf(at.y - (seen(foot.add(new Vector3(0, tall, 0)))?.y ?? at.y), wide);
    const plates: { readonly piece: LaidPiece; readonly at: LaidAt }[] = [];
    for (const each of this.laid.values()) {
      const { piece, foot, tall, givesWay, sign } = each;
      const at = seen(foot);
      if (at && givesWay) {
        plates.push({ piece, at: { spot: at, order: orderOf(ON_TOP.buttons, foot, eye) } });
        continue;
      }
      piece.put(sign ? hung(sign, at, width, height) : at && { spot: at, order: orderOf(ON_TOP.buttons, foot, eye), ...(tall > 0 && { size: sizeSeen(each, at) }) });
    }
    const hanging = putClear(plates);
    const allSeen = (points: readonly Vector3[]) => points.flatMap((point) => seen(point) ?? []);
    for (const { piece, points, lit, whole, middle } of this.covered.values()) {
      const at = seen(middle);
      const isFarOff = at !== null && (at.x < -FAR_OFF * width || at.x > (1 + FAR_OFF) * width);
      piece.over(isFarOff ? [] : allSeen(points), lightAt(Vector3.Distance(middle, eye.at)), this.orderOfCover(middle, whole, eye), lit && !isFarOff ? allSeen(lit) : undefined);
    }
    this.words.show(
      this.said.spoken,
      (id) => {
        const { headOf, nameOver } = this.said.by;
        const [tag, head] = [nameOver(id), headOf(id)];
        const name = tag && this.laid.get(tag);
        if (!name) return head && headSeen(seen(head), false);
        const at = seen(name.foot);
        return headSeen(at && { x: at.x, y: at.y - sizeSeen(name, at).height }, true);
      },
      { width, height },
      hanging,
    );
  }

  /** The nearer one on top, but a part always over its whole, whichever of their middles is nearer. */
  private orderOfCover(middle: Vector3, whole: Piece | null, eye: Eye): number {
    const under = whole && this.covered.get(whole);
    const order = orderOf(ON_TOP.coverings, middle, eye);
    return under ? Math.max(order, orderOf(ON_TOP.coverings, under.middle, eye) + 1) : order;
  }
}

/** Puts plates where they hang, those further off over the nearer ones they would be hidden by. Gives what is taken by them then. */
function putClear(plates: readonly { readonly piece: LaidPiece; readonly at: LaidAt }[]): readonly Taking[] {
  const fromFarOff = plates.toSorted((one, other) => one.at.order - other.at.order);
  const places = oneOverAnother(fromFarOff.map(({ piece, at }) => ({ at, takes: piece.takes })));
  return fromFarOff.map(({ piece, at: hangs }, index) => {
    const at = places[index] ?? hangs;
    piece.put(at);
    return { at, takes: piece.takes };
  });
}

const headSeen = (spot: Spot | null, isNamed: boolean): HeadSeen | null => spot && { spot, isNamed };

/** Where a sign hangs at its edge; nowhere while what it points to isn't off that side. */
function hung(edge: SignSide, at: Vector3 | null, width: number, height: number): LaidAt | null {
  const isBeyond = at !== null && (edge === "left" ? at.x < 0 : at.x > width);
  return isBeyond ? { spot: { x: 0, y: SIGNS_DOWN * height }, edge, order: ON_TOP.signs * LAYERS } : null;
}

const sizeOf = (high: number, wide: number) => ({ width: Math.max(SMALLEST.width, high * wide), height: Math.max(SMALLEST.height, high) });

/** How strong the light on a thing so far off is, as a share of the strongest. */
function lightAt(away: number): number {
  return LIT.least + (1 - LIT.least) * shareOf(away, LIT.near, LIT.far);
}

/** Of two things of a kind the nearer one is on top. */
function orderOf(onTop: number, at: Vector3, eye: Eye): number {
  return Math.round((onTop - Vector3.Distance(at, eye.at)) * LAYERS);
}
