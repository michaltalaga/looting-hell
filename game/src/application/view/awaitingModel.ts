/** Somebody who waits at the gate for the band to come back. */
export interface AwaitingModel {
  /** Who they are among those of the game's world who fight in no battle. */
  readonly villagerId: string;
  readonly name: string;
  readonly trade: string;
  /** What is told of them until the band has come before them, and after that. */
  readonly waits: string;
  readonly verdict: string;
}

/** Whoever of Hell's customs sits at the desk there. */
export interface CustomsModel extends AwaitingModel {
  /** What they say to whoever comes up to them. */
  readonly asks: string;
}

/** Whoever had the mission done, who waits for the band to come back from it. */
export interface ClientModel extends AwaitingModel {
  /** Whether what they asked for is done. */
  readonly isServed: boolean;
  /** The thing they are handed, by its prop, and which fighter brought it, where that is known; null where there is none to hand over. */
  readonly takes: { readonly propId: string; readonly broughtBy: string | null } | null;
}
