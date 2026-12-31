/**
 * A drollery: something funny in a grim world, such as a man in a hanging cage who won't come out for the rents. In the
 * margins of old prayer books, drolleries were the small jokes drawn round the most earnest pages, a few to a book. So they
 * are here: each turns up by chance, never all at once, and most go again. The game's people know nothing of it: a scene is
 * right without them, and what is to be seen of one is up to the code that shows it, which only asks whether it is there.
 */
export interface Drollery {
  readonly id: string;
  /** What an admin picks it by. */
  readonly name: string;
  /** What there is to see of it and where, for an admin. */
  readonly tells: string;
  /** How likely it is to turn up with a battle's end, from 0 to 1. One that `follows` another has none of its own. */
  readonly chance?: number;
  /** The one it comes with, by id, in place of a chance of its own: it is there whenever there is anything to see of that one, and from then on for as long as it lasts, that one gone or not. So somebody who came for the sake of a joke may stay. */
  readonly follows?: string;
  /** For how many battles it is there, one unless said; or for good, from the first time on. */
  readonly lasts?: number | "for-good";
  /** The occasion without which there is nothing to see of it, not even for an admin who switched it on, such as a grave for somebody to dig at. */
  readonly needs?: string;
  /** The occasion that it waits for when it turned up by chance, but not when an admin switched it on. */
  readonly suits?: string;
}

/** Those there are in a campaign, whatever the occasion. */
export interface DrolleriesThere {
  /** Those that turned up by chance, or came with one that did and stay, with how many battles the band had fought by then. */
  readonly byChance: Readonly<Record<string, number>>;
  /** Those that an admin switched on, there until switched off. */
  readonly switchedOn: readonly string[];
}

const NONE_THERE: DrolleriesThere = { byChance: {}, switchedOn: [] };

/** Of a campaign saved before there were any, there are none. */
export const drolleriesThere = (there: DrolleriesThere | undefined): DrolleriesThere => there ?? NONE_THERE;

/** Those that chance has there now, or that have stayed after one they came with, after so many battles: whoever was there before has been since then. */
export function turnedUp({ byChance, switchedOn }: DrolleriesThere, ids: readonly string[], battles: number): DrolleriesThere {
  return { byChance: Object.fromEntries(ids.map((id) => [id, byChance[id] ?? battles])), switchedOn };
}

export function switchedOn(there: DrolleriesThere, id: string): DrolleriesThere {
  return { ...there, switchedOn: [...new Set([...there.switchedOn, id])] };
}

/** Gone, whether an admin had switched it on or chance had brought it. */
export function switchedOff({ byChance, switchedOn: on }: DrolleriesThere, id: string): DrolleriesThere {
  const { [id]: _gone, ...others } = byChance;
  return { byChance: others, switchedOn: on.filter((other) => other !== id) };
}
