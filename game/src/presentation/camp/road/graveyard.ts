import type { Cemetery } from "./cemetery";
import type { GroundPoint, Standing } from "./ground";

/** Ground where the band's dead lie. Everybody has a grave by its number: as how manieth of them they died, counted from 0. Nobody who lies there is ever moved. */
export interface Graveyard {
  /** Where one comes in to it, as whoever stands there faces: its gate, if it has one. */
  readonly entrance: Standing;
  /** Whether it is fenced in, with a gate. */
  readonly hasGate: boolean;
  /** How it is with so many dead in it. */
  lay(dead: number): Cemetery;
  graveOf(index: number): Standing;
  /** Whether this one lies alone: once every place is taken, the dead share. */
  hasOwnGrave(index: number): boolean;
  /** Which of two graves is nearer to the back, by their numbers, or, in the same row, to where one comes in: less than 0 where the first is. */
  fromTheBack(one: number, other: number): number;
  /** Where those who carry somebody to this grave turn in, and may have to wait: from there they go along before the graves, and then up beside this one. */
  turnsIn(index: number): GroundPoint;
  /** How far up the road they leave it for there, in metres; null: where everybody leaves it for the camp. */
  offTheRoadAt(index: number): number | null;
  /** Places for those who see somebody buried, the best first, so far from each other: in nobody's way there, and all looking in. */
  lookingIn(apart: number): readonly Standing[];
}

/** Two of them, of which the `first` was given up with so many dead in it: whoever died after them lies in the one in use `now`. */
export function afterwards(first: Graveyard, left: number, now: Graveyard): Graveyard {
  const where = (index: number) => (index < left ? { yard: first, nth: index } : { yard: now, nth: index - left });
  const hasOwnGrave = (index: number) => {
    const { yard, nth } = where(index);
    return yard.hasOwnGrave(nth);
  };
  return {
    entrance: now.entrance,
    hasGate: now.hasGate,
    lay: (dead) => {
      const since = now.lay(Math.max(0, dead - left));
      return { ...since, hasOwnGrave, graves: [...first.lay(Math.min(left, dead)).graves, ...since.graves] };
    },
    graveOf: (index) => {
      const { yard, nth } = where(index);
      return yard.graveOf(nth);
    },
    hasOwnGrave,
    fromTheBack: (one, other) => {
      const [a, b] = [where(one), where(other)];
      return a.yard === b.yard ? a.yard.fromTheBack(a.nth, b.nth) : one - other;
    },
    turnsIn: (index) => {
      const { yard, nth } = where(index);
      return yard.turnsIn(nth);
    },
    offTheRoadAt: (index) => {
      const { yard, nth } = where(index);
      return yard.offTheRoadAt(nth);
    },
    lookingIn: (apart) => now.lookingIn(apart),
  };
}
