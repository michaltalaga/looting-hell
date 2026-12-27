import { Matrix } from "@babylonjs/core";
import type { BattleState } from "../../../domain/battle/battleState";
import { isStanding } from "../../../domain/battle/battleState";
import type { DoorId } from "../../../domain/battle/board";
import type { Door } from "../../../domain/battle/doors";
import { isDoorOpen } from "../../../domain/battle/doors";
import { covers, distanceTo, seenFrom } from "../../../domain/battle/footprint";
import type { PropDefinition } from "../../../domain/model/battlefield";
import type { StageFrame } from "../boardStage";
import type { StandingHouse } from "../standingHouses";
import type { HousePick, HungLeaf, OnPage, PageSpot, Roof } from "./housePicks";
import { isLeafAt, isRoofAt, spotUnder } from "./housePicks";
import { pieceMatrix } from "./piecePlace";

/** How far a door swings, in degrees, until it lies along the wall, and how long that takes, in seconds. */
const WIDE_OPEN = 172;
const SWING_SECONDS = 0.35;
/** Whoever is within this many metres of a door as it opens has opened it. */
const AT_HAND = 1.6;
/** Its hinges come off the middle of the wall as it swings, or it would end in it: as far as the wall is thick, and half as much as the leaf is. */
const LEAF_THICKNESS = 0.06;
/** A part that isn't there is drawn as nothing at all. */
const GONE = Matrix.Scaling(0, 0, 0);

/** A door's leaf: how far open it is, from 0 to 1, and which way it swings: 1 into the house, -1 out of it. */
interface Leaf {
  readonly door: Door;
  readonly top: Top;
  readonly propId: string;
  readonly width: number;
  readonly height: number;
  open: number;
  way: 1 | -1;
}

/** The top of a house, its roof with the upper part of its walls. */
interface Top {
  readonly house: StandingHouse;
  readonly roof: Roof;
  isOff: boolean;
}

/** What battles need to know to show the houses: the battle as the player sees it, and whether to see into all of them. */
export interface HousesSeen {
  readonly state: Pick<BattleState, "fighters" | "openDoors">;
  readonly looksInside: boolean;
}

export const housesSeen = ({ state, looksInside = false }: StageFrame): HousesSeen => ({ state, looksInside });

/**
 * The parts of a board's houses that move: the top comes off a house while there is somebody in it to be seen, and
 * each door swings open, away from whoever opens it, and shut.
 */
export class HouseParts {
  private readonly tops: readonly Top[];
  private readonly leaves: readonly Leaf[];
  /** Nothing has been shown yet: doors that stand open have stood so before. */
  private isNew = true;

  constructor(houses: readonly StandingHouse[], props: readonly PropDefinition[]) {
    const sizeOf = (propId: string) => props.find(({ id }) => id === propId)?.size;
    this.tops = houses.map((house) => {
      const eaves = sizeOf(house.piece.propId)?.height ?? 0;
      const { height: ridge, ...sides } = sizeOf(house.house.top) ?? { ...house.floor, height: eaves };
      return { house, roof: { ground: { ...house.floor, ...sides }, eaves, ridge }, isOff: false };
    });
    this.leaves = this.tops.flatMap((top) => {
      const { house: { door: propId }, doors } = top.house;
      const size = sizeOf(propId);
      return doors.map((door): Leaf => ({ door, top, propId, width: size?.width ?? door.ground.width, height: size?.height ?? 0, open: 0, way: 1 }));
    });
  }

  /** The props these parts are drawn as. */
  get propIds(): readonly string[] {
    return [...new Set([...this.tops.map(({ house }) => house.house.top), ...this.leaves.map(({ propId }) => propId)])];
  }

  /** Where every one of this prop stands now. */
  placesOf(propId: string): readonly Matrix[] {
    return [
      ...this.tops.filter(({ house }) => house.house.top === propId).map(({ house, isOff }) => (isOff ? GONE : pieceMatrix(house.piece))),
      ...this.leaves.filter((leaf) => leaf.propId === propId).map(placeOf),
    ];
  }

  /** Moves the parts on by so many seconds. Says whether any of them did. */
  follow({ state, looksInside }: HousesSeen, seconds: number): boolean {
    const standing = state.fighters.filter(isStanding);
    let moved = this.isNew;
    for (const top of this.tops) {
      const isOff = looksInside || standing.some(({ at }) => covers(top.house.floor, at));
      moved ||= isOff !== top.isOff;
      top.isOff = isOff;
    }
    for (const leaf of this.leaves) {
      const bound = isDoorOpen(state, leaf.door) ? 1 : 0;
      if (leaf.open === bound) continue;
      const { ground } = leaf.door;
      const opener = leaf.open === 0 && standing.filter(({ at }) => distanceTo(ground, at) < AT_HAND).toSorted((one, other) => distanceTo(ground, one.at) - distanceTo(ground, other.at))[0];
      if (opener) leaf.way = seenFrom(ground, opener.at).z > 0 ? 1 : -1;
      const step = this.isNew ? 1 : seconds / SWING_SECONDS;
      leaf.open = bound > leaf.open ? Math.min(1, leaf.open + step) : Math.max(0, leaf.open - step);
      moved = true;
    }
    this.isNew = false;
    return moved;
  }

  /** What of the houses is seen at this spot of the picture. */
  pick(spot: PageSpot, onPage: OnPage): HousePick | null {
    const doorId = this.doorAt(spot, onPage);
    if (doorId !== null) return { doorId };
    const top = this.tops.find(({ isOff, roof }) => !isOff && isRoofAt(roof, spot, onPage));
    return top ? { ground: spotUnder(top.roof, top.house.floor, spot, onPage) } : null;
  }

  /** The door whose leaf is there. */
  private doorAt(spot: PageSpot, onPage: OnPage): DoorId | null {
    return this.leaves.find((leaf) => isLeafAt({ ...leaf, place: placeOf(leaf), seenFrom: sidesSeen(leaf) }, spot, onPage))?.door.id ?? null;
  }
}

/** From which of its sides a leaf is seen: the house's top hides one that is open inside it, and the inside of a shut one. */
function sidesSeen({ top, open, way }: Leaf): HungLeaf["seenFrom"] {
  if (top.isOff) return "both";
  if (open === 0) return "outside";
  return way === 1 ? "nowhere" : "both";
}

/** A leaf turned about its hinges, which are on its right as seen from outside, its own -X. */
function placeOf({ door: { ground }, width, open, way }: Leaf): Matrix {
  const swung = smooth(open);
  const off = -way * swung * (ground.depth / 2 + LEAF_THICKNESS / 2);
  return Matrix.Translation(width / 2, 0, 0)
    .multiply(Matrix.RotationY((way * swung * WIDE_OPEN * Math.PI) / 180))
    .multiply(Matrix.Translation(-width / 2, 0, off))
    .multiply(pieceMatrix(ground));
}

const smooth = (share: number): number => share * share * (3 - 2 * share);
