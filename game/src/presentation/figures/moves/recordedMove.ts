import { BAKE_FPS } from "../body";

/** One clip of a body as it plays, row by row: plain numbers no engine has a hold of, so that they may be kept, and come from a thread beside the page. */
export interface RecordedMove {
  /** How many rows it has, and how many of them it plays a second. */
  readonly rows: number;
  readonly rate: number;
  /** Whether it is a clip of the model that the body was lent moves of. */
  readonly isLent: boolean;
  /** The matrices of the body's bones, once for each way its parts sit in the model. */
  readonly bones: readonly Float32Array[];
  /** Each socket bone's place in the model. */
  readonly sockets: ReadonlyMap<string, Float32Array>;
  /** Where each joint is in the model: three numbers a row. */
  readonly joints: readonly Float32Array[];
}

/** Which clips are wanted of a body, by the address of its model. */
export interface MovesAsked {
  readonly model: string;
  /** A model with the same bones whose clips it takes where it lacks them. What those don't move stays as its own clip `after` starts, such as fingers closed round what it holds, and what it holds in them. */
  readonly lent: { readonly model: string; readonly after: string } | null;
  /** The clips' names, each with how many rows a second it is recorded in. */
  readonly clips: ReadonlyMap<string, number>;
  /** The parts of the model that don't say how thick the body is, such as a peg in place of a leg it still has. */
  readonly leftOut: ReadonlySet<string>;
  /** Only how each clip begins. */
  readonly still: boolean;
}

/** In place of a clip's name: the body standing as it is modelled, in one row, for one that has none of the clips wanted of it. */
export const AS_MODELLED = "";

/** The moves of a body that were recorded, by their clips' names. A clip it hasn't got is left out; without any, there is `AS_MODELLED`. */
export type RecordedMoves = ReadonlyMap<string, RecordedMove>;

/** Clips to be recorded, each at its own rate where it needs more rows a second than most. */
export const atRates = (clips: Iterable<string>, rates: ReadonlyMap<string, number>): ReadonlyMap<string, number> => new Map([...clips].map((clip) => [clip, rates.get(clip) ?? BAKE_FPS]));

/** Whatever has bodies' moves recorded elsewhere than in the picture they are shown in. */
export interface MoveSource {
  recorded(asked: MovesAsked): Promise<RecordedMoves>;
  /** Has moves recorded that a picture will need later, whenever there is nothing more pressing. */
  ahead(asked: MovesAsked): void;
}

/** All the numbers of a move. */
export const numbersOf = ({ bones, sockets, joints }: RecordedMove): readonly Float32Array[] => [...bones, ...sockets.values(), ...joints];
