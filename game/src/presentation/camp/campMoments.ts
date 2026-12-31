/** The ways pieces of a building, or of a grave, go up, as `pipeline/camp/raising.py` names them: earth is heaped up, stone and great bones rise out of the ground, a wall's dark lining goes up behind its boards, posts are stood up, beams let down into place, boards knocked on, a tent's cloth hauled up, other cloth let down from its top, small things set down and fires lit. */
export const WAYS = ["heap", "rise", "line", "stand", "lower", "knock", "hoist", "unroll", "set", "kindle"] as const;
export type Way = (typeof WAYS)[number];

/** The way a piece goes: up into its place, or down out of it. */
export type Direction = "up" | "down";

/** What the player does to see something else of the camp: moves over it, goes nearer to something or back, goes straight up or down, or looks round to the sides. */
export type Steered = "moves" | "nears" | "rises" | "looksRound";

/** What happens in the camp before the player's eyes, for whoever wants to go along with it, such as with a sound. */
export type CampMoment =
  /** All of the camp is there to be looked at. */
  | { readonly type: "opened" }
  /** The player picks something that is seen there, or turns away from what they picked, by a click on the picture. */
  | { readonly type: "picked" }
  /** A building is about to change. */
  | { readonly type: "workBegins" }
  /** A piece of a building going up or being torn down strikes the ground or the building. */
  | { readonly type: "pieceStrikes"; readonly way: Way; readonly direction: Direction }
  /** A building stands whole. */
  | { readonly type: "buildingRaised" }
  /** The band comes home with something to be sold, or to be paid for. */
  | { readonly type: "lootBrought" }
  /** Something that was carried out of Hell is thrown down before somebody who buys it; `isLarge`: out of both arms. */
  | { readonly type: "lootThrownDown"; readonly isLarge: boolean }
  /** What the band had to declare has been stamped. */
  | { readonly type: "declarationStamped" }
  /** What is paid gets into somebody's hand. */
  | { readonly type: "lootPaid"; readonly isCoin: boolean }
  /** The player moves the viewer. */
  | { readonly type: "steered"; readonly how: Steered };

export type CampListener = (moment: CampMoment) => void;

/** Several who go along with it, as one. */
export const allHear = (...listeners: readonly CampListener[]): CampListener => (moment) => {
  for (const hear of listeners) hear(moment);
};
