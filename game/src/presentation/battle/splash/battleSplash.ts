import type { Child, Drawn, Piece, PieceOf } from "../../ui/piece";
import { box, drawing, paragraph } from "../../ui/pieces";
import "../../dom/title/styles/moltenMotion.css";
import "./battleSplash.css";

/** How long a title takes to slam down, in milliseconds: the shake and the ash shaken off it come as it lands (`battleSplash.css`). */
const SLAM_LANDS_MS = 420;

/** Ash in the air over a battle. How it drifts is up to whatever draws the interface, which is a provider of it. */
export interface Ash {
  readonly drawn: Drawn;
  /** Something has just slammed down in the middle of it, and ash flies off that. */
  burst(): void;
  /** It is no longer seen. */
  stop(): void;
}

/** What a splash needs from its surroundings, so tests can stand in for them. */
export interface SplashEnvironment {
  /** Ash for one splash. */
  readonly ash: () => Ash;
  /** The player asked for less motion. */
  readonly still: boolean;
}

/** What a splash says, once it has slammed down: `name` tells it from others. */
export interface SplashTitle {
  readonly name: string;
  readonly piece: Piece;
}

/** What a splash differs in from another. */
export interface SplashAbout {
  readonly testId: string;
  readonly name?: string;
  /** Null for a splash that says nothing. */
  readonly title: SplashTitle | null;
}

/** How a splash is now. */
export interface SplashNow {
  /** How far what plays under it is, which its look goes by. */
  readonly stage: string;
  /** What a click or a key does; undefined while they are the battle's own again. */
  readonly anything: (() => void) | undefined;
  /** What lies under all of it, and over it. */
  readonly under?: Child;
  readonly over?: Child;
}

/**
 * A title on a parchment nailed up over a battle, in falling ash and a frame of cold smoke: it slams down, then goes up out
 * of the field's way. The splash covers the whole screen, so a click anywhere is a click on it.
 */
export class BattleSplash {
  private readonly env: SplashEnvironment;
  private readonly about: SplashAbout;
  /** Has it shown again. */
  private readonly changed: () => void;
  private readonly ash: Ash;
  private title: "waits" | "shown" | "landed" = "waits";
  private landing: ReturnType<typeof setTimeout> | null = null;

  constructor(env: SplashEnvironment, about: SplashAbout, changed: () => void) {
    this.env = env;
    this.about = about;
    this.changed = changed;
    this.ash = env.ash();
  }

  /** Has the title slam down, once. */
  slam(): void {
    if (this.title !== "waits" || !this.about.title) return;
    this.title = "shown";
    this.landing = setTimeout(() => this.land(), SLAM_LANDS_MS);
    this.changed();
  }

  piece({ stage, anything, under, over }: SplashNow): PieceOf<"part"> {
    const { testId, name = "", title } = this.about;
    const [shown, landed] = [this.title === "waits" ? "" : "shown", this.title === "landed" ? "landed" : ""];
    const splash = box(
      { name: `battle-splash ${name}`, key: testId, marks: { testid: testId, stage } },
      under,
      box({ name: "splash-smoke" }),
      drawing(this.ash.drawn),
      box({ name: `splash-dust ${landed}` }),
      title && box({ name: `splash-title ${shown} ${landed}`, marks: { title: title.name } }, title.piece),
      paragraph({ name: "splash-skip" }, "Click to skip"),
      over,
    );
    return { ...splash, anything };
  }

  dispose(): void {
    if (this.landing !== null) clearTimeout(this.landing);
    this.ash.stop();
  }

  /** The screen shakes, and ash and dust fly off the parchment. */
  private land(): void {
    if (this.env.still) return;
    this.title = "landed";
    this.ash.burst();
    this.changed();
  }
}

/** Hell's dark over all of a battle, or the last of it as it goes. */
export const splashDark = (isGone: boolean, ...within: readonly Child[]): PieceOf<"part"> => box({ name: `splash-dark ${isGone ? "gone" : ""}` }, ...within);
