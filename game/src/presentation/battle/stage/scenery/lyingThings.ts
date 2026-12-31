import type { PropLook } from "../../../../domain/model/scenery";
import type { Matrix } from "../../../space/matrix";
import { lyingPlace } from "./lyingPlace";
import type { BoardSeen, MovingParts } from "./movingParts";
import { GONE } from "./movingParts";
import { pieceMatrix } from "./piecePlace";

/** What lies on the board to be taken up: gone from there once somebody has it on them, and out of sight on a floor that isn't shown. */
export class LyingThings implements MovingParts {
  readonly propIds: readonly string[];
  readonly cellarIds: readonly string[];
  private readonly things: readonly string[];
  private readonly props: readonly PropLook[];
  private places: ReadonlyMap<string, readonly Matrix[]> = new Map();
  /** What lay where when that was last looked at. */
  private lay = "";

  /** `things` are the props of all there may ever be, one for each thing, known to the player or not; `props` what those look like, and what they may rest on. */
  constructor(things: readonly string[], props: readonly PropLook[]) {
    this.things = things;
    this.props = props;
    this.propIds = [...new Set(things)];
    this.cellarIds = this.propIds;
  }

  placesOf(propId: string): readonly Matrix[] {
    const lying = this.places.get(propId) ?? [];
    return this.things.filter((thing) => thing === propId).map((_, index) => lying[index] ?? GONE);
  }

  follow({ field, storeys }: BoardSeen): boolean {
    const seen = field.things.filter(({ at }) => storeys.shows(at));
    const lie = JSON.stringify(seen);
    if (lie === this.lay) return false;
    this.lay = lie;
    this.places = new Map(this.propIds.map((propId) => [propId, seen.filter((thing) => thing.propId === propId).map((thing) => pieceMatrix(lyingPlace(thing, this.props)))]));
    return true;
  }
}
