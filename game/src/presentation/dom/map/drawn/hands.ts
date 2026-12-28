import { blots } from "./blots";

/** How somebody goes over a picture with a tool. Lengths are in the picture's points, times in seconds. */
export interface Hand {
  /** Its way is found over squares so wide: it goes through each that has enough to be done in it, as a share of its points, and with `full` there is as much as anywhere. */
  readonly square: number;
  readonly enough: number;
  readonly full: number;
  /** How many squares away it looks for where to go on, before the tool is lifted. */
  readonly reach: number;
  /** What is weighed against how near the next square is, in squares: a turn right back, each square it leaves the leftmost one behind, and little to be done there. */
  readonly weighed: { readonly turn: number; readonly ahead: number; readonly little: number };
  /** Lifted, it goes for what lies far left, however far off that is, rather than for what is near. */
  readonly near: number;
  /** How far it gets in a second, on the picture and lifted over it; it goes slower or faster for all of it to take no less and no more than this. */
  readonly pace: { readonly down: number; readonly lifted: number };
  readonly takes: { readonly least: number; readonly most: number };
  /** How far round its tip it does what is to be done, at a spot. */
  readonly tip: (x: number, y: number) => number;
}

/** A pen draws along each line as far as it goes; finer ones beside it come with it. */
export const PEN: Hand = {
  square: 11,
  enough: 0.07,
  full: 0.33,
  reach: 2,
  weighed: { turn: 1.6, ahead: 0.14, little: 1.2 },
  near: 0.35,
  pace: { down: 2600, lifted: 5200 },
  takes: { least: 3, most: 5 },
  tip: () => 12,
};

/** So wide is a stroke of the brush at the most, and at the least where its hairs part, which they do about every so many points. */
const STROKE = { most: 46, least: 30, parts: 15 } as const;

/** A brush covers all there is, stroke beside stroke. */
export const BRUSH: Hand = {
  square: 44,
  enough: 0.12,
  full: 0.5,
  reach: 1,
  weighed: { turn: 0.9, ahead: 0.5, little: 0.2 },
  near: 0.6,
  pace: { down: 1500, lifted: 2600 },
  takes: { least: 2.5, most: 5 },
  tip: (x, y) => STROKE.least + (STROKE.most - STROKE.least) * blots(x / STROKE.parts, y / STROKE.parts),
};
