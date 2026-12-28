import type { Matrix } from "@babylonjs/core";
import { thingsLying } from "../../../domain/battle/thingsLying";
import type { BoardSeen, MovingParts } from "./movingParts";
import { GONE } from "./movingParts";
import { pieceMatrix } from "./piecePlace";

/** They are turned with their front to the near side of the board, where the band comes from. */
const TO_THE_BAND = 180;

/** What lies on the board to be taken up: gone from there once somebody has it on them, and out of sight on a floor that isn't shown. */
export class LyingThings implements MovingParts {
  readonly propIds: readonly string[];
  readonly cellarIds: readonly string[];
  private readonly things: readonly string[];
  private places: ReadonlyMap<string, readonly Matrix[]> = new Map();
  /** What lay where when that was last looked at. */
  private lay = "";

  /** The props of all there may ever be, one for each thing, known to the player or not. */
  constructor(things: readonly string[]) {
    this.things = things;
    this.propIds = [...new Set(things)];
    this.cellarIds = this.propIds;
  }

  placesOf(propId: string): readonly Matrix[] {
    const lying = this.places.get(propId) ?? [];
    return this.things.filter((thing) => thing === propId).map((_, index) => lying[index] ?? GONE);
  }

  follow({ state, storeys }: BoardSeen): boolean {
    const seen = thingsLying(state).filter(({ at }) => storeys.shows(at));
    const lie = JSON.stringify(seen);
    if (lie === this.lay) return false;
    this.lay = lie;
    this.places = new Map(this.propIds.map((propId) => [propId, seen.filter((thing) => thing.propId === propId).map(({ at }) => pieceMatrix({ at, turn: TO_THE_BAND }))]));
    return true;
  }
}
