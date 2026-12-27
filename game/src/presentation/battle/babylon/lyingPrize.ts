import type { Matrix } from "@babylonjs/core";
import type { Point } from "../../../domain/battle/point";
import { lyingPrize } from "../../../domain/battle/prize";
import type { BoardSeen, MovingParts } from "./movingParts";
import { GONE } from "./movingParts";
import { pieceMatrix } from "./piecePlace";

/** It is turned with its front to the near side of the board, where the band comes from. */
const TO_THE_BAND = 180;

/** What one side has come for, as it lies on the board: gone from there once somebody has it on their back, and out of sight on a floor that isn't shown. */
export class LyingPrize implements MovingParts {
  readonly propIds: readonly string[];
  readonly cellarIds: readonly string[];
  private at: Point | null = null;

  constructor(propId: string) {
    this.propIds = [propId];
    this.cellarIds = this.propIds;
  }

  placesOf(propId: string): readonly Matrix[] {
    if (!this.propIds.includes(propId)) return [];
    return [this.at ? pieceMatrix({ at: this.at, turn: TO_THE_BAND }) : GONE];
  }

  follow({ state, storeys }: BoardSeen): boolean {
    const before = this.at;
    const at = lyingPrize(state)?.at ?? null;
    this.at = at && storeys.shows(at) ? at : null;
    return this.at !== before;
  }
}
