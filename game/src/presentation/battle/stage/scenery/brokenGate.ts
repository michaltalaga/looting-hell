import type { BarrierShown } from "../../../../application/view/battle/battlePicture";
import type { PieceShown } from "../../../../application/view/battle/boardPicture";
import { seenFrom } from "../../../../domain/battle/footprint";
import type { PropLook } from "../../../../domain/model/scenery";
import { within } from "../../../../domain/shares";
import { Matrix } from "../../../space/matrix";
import { Vector3 } from "../../../space/vector3";
import type { OnPage, PageSpot } from "./housePicks";
import { isLeafAt } from "./housePicks";
import type { BoardSeen, MovingParts } from "./movingParts";
import { pieceMatrix } from "./piecePlace";

/** How long it takes to fall once it gives way, in seconds: its sound lands just then (`tools/sounds/recipes.ts`). */
export const FALLING_SECONDS = 1.1;
/** How long it trembles after a blow, in seconds; how often it goes to and fro meanwhile, and how far at first, in radians. */
const TREMBLING_SECONDS = 0.45;
const TREMBLES = 4;
const TREMBLE = 0.035;
/** Flat on the ground, in radians. */
const LYING = Math.PI / 2;
/** Along its foot. */
const ALONG = new Vector3(1, 0, 0);

/** A part of it, such as one leaf of a gate: where it stands, and how large it is. */
interface Part {
  readonly piece: PieceShown;
  readonly size: PropLook["size"];
}

/** What is to be broken down on a board: it trembles at every blow, and falls away from whoever strikes the last one. */
export class BrokenGate implements MovingParts {
  readonly propIds: readonly string[];
  readonly cellarIds: readonly string[] = [];
  private readonly parts: readonly Part[];
  private barrier: BarrierShown | null = null;
  /** Seconds of trembling still to come, and how far it has fallen: from 0 to 1. */
  private trembling = 0;
  private fallen = 0;

  constructor(pieces: readonly PieceShown[], props: readonly PropLook[], propId: string | null) {
    this.parts = pieces.filter((piece) => piece.propId === propId).flatMap((piece) => props.filter(({ id }) => id === propId).map(({ size }) => ({ piece, size })));
    this.propIds = propId !== null && this.parts.length > 0 ? [propId] : [];
  }

  placesOf(propId: string): readonly Matrix[] {
    return this.propIds.includes(propId) ? this.parts.map((part) => this.placeOf(part)) : [];
  }

  follow({ field: { barrier } }: BoardSeen, seconds: number): boolean {
    const [before, wasTrembling, hadFallen] = [this.barrier, this.trembling, this.fallen];
    this.barrier = barrier;
    if (!barrier) return false;
    const isStruck = before !== null && barrier.left < before.left;
    this.trembling = isStruck ? TREMBLING_SECONDS : Math.max(0, wasTrembling - seconds);
    this.fallen = barrier.left > 0 ? 0 : before === null ? 1 : within(hadFallen + seconds / FALLING_SECONDS);
    return this.trembling !== wasTrembling || this.fallen !== hadFallen;
  }

  /** Whether it is seen at this spot of the picture, while it stands. */
  isAt(spot: PageSpot, onPage: OnPage): boolean {
    return this.barrier !== null && this.barrier.left > 0 && this.parts.some((part) => isLeafAt({ place: this.placeOf(part), width: part.size.width, height: part.size.height, seenFrom: "both" }, spot, onPage));
  }

  /** It turns about the edge of its foot that is away from whoever struck it, so that it comes to lie on the ground and not in it. */
  private placeOf({ piece, size }: Part): Matrix {
    const from = this.barrier?.struckFrom;
    const away = from && seenFrom(piece, from).z > 0 ? -1 : 1;
    const edge = (away * size.depth) / 2;
    return Matrix.Translation(0, 0, -edge)
      .multiply(Matrix.RotationAxis(ALONG, away * this.leaning))
      .multiply(Matrix.Translation(0, 0, edge))
      .multiply(pieceMatrix(piece));
  }

  /** How far it leans from upright, in radians: it falls the faster the further it is down. */
  private get leaning(): number {
    const left = this.trembling / TREMBLING_SECONDS;
    return this.fallen > 0 ? LYING * this.fallen ** 2 : TREMBLE * left * Math.abs(Math.sin(left * TREMBLES * Math.PI));
  }
}
