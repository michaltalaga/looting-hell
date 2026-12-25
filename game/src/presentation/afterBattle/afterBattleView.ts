import type { FigureModel } from "../../application/figures";
import type { Fate } from "../../application/view/viewModel";
import type { CampSetting } from "../camp/campScene";

/** Somebody who fought, as they are shown after the battle. */
export interface Fought {
  readonly id: string;
  readonly recruitId: string;
  readonly figure: FigureModel;
  /** Whether they were taken out, so that nobody knows yet what became of them. */
  readonly fell: boolean;
  /** What the player reads and clicks of them: the view lays it where they are seen. */
  readonly tag: HTMLElement;
}

/**
 * One way of showing everybody who fought once a battle is over, such as in 3D before the gate of Hell: a provider,
 * chosen at the composition root. It tells no fate by itself: whoever fell lies there until it is told what became of them.
 */
export interface AfterBattleView {
  readonly element: HTMLElement;
  /** Resolves once everybody can be seen. */
  readonly opened: Promise<void>;
  /** Turns to a fallen fighter, who hangs between life and death until their fate is shown. */
  awaitFate(fighterId: string): void;
  showFate(fighterId: string, fate: Fate): void;
  /** Looks at everybody again. */
  lookAtAll(): void;
  dispose(): void;
}

export type AfterBattleViewMaker = (setting: CampSetting, fought: readonly Fought[]) => AfterBattleView;
