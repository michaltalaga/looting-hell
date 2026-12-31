import { injuryMeshes } from "../../battle/injuredFigure";
import type { FigureEngine } from "../../engine/figureEngine";
import { ASIDE, BitByBit, IN_A_HURRY } from "../../figures/bitByBit";
import type { Body } from "../../figures/body";
import { ARMS_FULL } from "../../figures/clips";
import type { MovesAsked } from "../../figures/moves/recordedMove";
import { atRates } from "../../figures/moves/recordedMove";
import { Readied } from "../../figures/readied";
import { STANDING, STANDING_RATES } from "../../figures/standing";
import { STEPS_RATE } from "../../figures/stride";
import { MARKERS_WALKS } from "../onFoot/bearing";
import { BEARERS_WALKS } from "../onFoot/carrying/moves";
import type { CampFigure } from "../road/campLook";
import { OWN_CLIPS, POSES } from "../road/poses";
import type { Move } from "./laidOver";

/** The pose a figure's hands are closed in round what they hold: the camp's clips leave fingers as this one has them. */
const HANDS_CLOSED = "idle";
/** Rows a second for the clips that need more than others. */
const RATES = new Map([...STANDING_RATES, ...["walk", ARMS_FULL.walking, ...BEARERS_WALKS, ...MARKERS_WALKS].map((clip) => [clip, STEPS_RATE] as const)]);
/** So many of one figure may be seen at once with each move flowing into the next; any more show the move that shows the most. */
const FLOWING = 32;

/** The moves that a figure needs to do this in camp. `still`: only how each begins. */
export const movesDoing = (clip: string, figure: CampFigure, still = false): MovesAsked => ({
  model: figure.body,
  lent: OWN_CLIPS.has(clip) || !figure.campClips ? null : { model: figure.campClips, after: HANDS_CLOSED },
  clips: atRates(isStanding(clip) ? STANDING : [clip], RATES),
  leftOut: injuryMeshes(figure),
  still,
});

/** Whether a figure can do this at all. */
export const canDo = ({ campClips }: CampFigure, clip: string): boolean => OWN_CLIPS.has(clip) || campClips !== null;

const nameOf = (figure: CampFigure, clip: string): string => `${figure.body} ${clip}`;

const isStanding = (clip: string): boolean => clip === POSES.stand.clip;

/**
 * The moves that figures have at hand. Each figure doing each thing is made ready once, for everybody who does it, a
 * little every frame, so the camp never stands still for it.
 */
export class BandMoves {
  private readonly engine: FigureEngine;
  private readonly still: boolean;
  private readonly bodies = new Readied<Body>();
  private readonly work = new BitByBit();
  private isAwaited = false;
  /** What nobody waits for but somebody at leisure. */
  private readonly mayWait = new Set<string>();

  /** `still`: nobody ever moves, so only how each pose begins is made ready. */
  constructor(engine: FigureEngine, still = false) {
    this.engine = engine;
    this.still = still;
  }

  /** A figure doing one thing: asked for the first time, it starts to load. Null for one that couldn't be made ready. */
  ask(figure: CampFigure, clip: string): Body | "waiting" | null {
    const name = nameOf(figure, clip);
    return this.bodies.ask(name, async () => {
      try {
        const spare = isStanding(clip) && !this.still ? FLOWING : 0;
        return await this.work.add(name, await this.engine.bodyOf({ ...movesDoing(clip, figure, this.still), spare }));
      } catch (error) {
        console.warn(`${name} couldn't be drawn`, error);
        throw error;
      }
    });
  }

  /** The same, or null until it is there. */
  get(figure: CampFigure, clip: string): Body | null {
    const body = this.ask(figure, clip);
    return body === "waiting" ? null : body;
  }

  /** Whether a figure can do this at all. */
  has(figure: CampFigure, clip: string): boolean {
    return canDo(figure, clip);
  }

  /** A move of a figure, once it is ready: for whoever works out how its steps go. */
  moveOf(figure: CampFigure, clip: string): Move | null {
    const body = this.has(figure, clip) ? this.get(figure, clip) : null;
    const rows = body?.clips.get(clip);
    return body && rows ? { body, rows } : null;
  }

  /** Whether a figure has all of these moves at hand that it can do at all; those it lacks are made ready, in a hurry if the player sees somebody wait for them. */
  hasReady(figure: CampFigure, clips: readonly string[], isInSight = true): boolean {
    const isWaiting = clips.filter((clip) => this.has(figure, clip)).map((clip) => this.ask(figure, clip)).includes("waiting");
    if (isWaiting && isInSight) this.hurry();
    return !isWaiting;
  }

  /** Has these moves made ready, in the next frame, only once nothing else is left to make ready. */
  letWait(figure: CampFigure, clips: readonly string[]): void {
    for (const clip of clips) this.mayWait.add(nameOf(figure, clip));
  }

  /** Somebody isn't drawn yet, or can't begin what they are to do: more is made ready in the next frame. */
  hurry(): void {
    this.isAwaited = true;
  }

  /** Makes a little more of what was asked for ready, once a frame. */
  goOn(): void {
    this.work.goOn(this.isAwaited ? IN_A_HURRY : ASIDE, { last: this.mayWait });
    this.isAwaited = false;
    this.mayWait.clear();
  }

  /** Whether anything is still being made ready. */
  get areComing(): boolean {
    return this.bodies.coming.length > 0;
  }
}
