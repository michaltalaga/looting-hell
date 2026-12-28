import type { AssetContainer, Mesh, Scene } from "@babylonjs/core";
import type { BakedBody } from "../../../battle/babylon/bakedBody";
import { bakeBody } from "../../../battle/babylon/bakedBody";
import type { Steps } from "../../../battle/babylon/bitByBit";
import { ASIDE, BitByBit, IN_A_HURRY } from "../../../battle/babylon/bitByBit";
import { ARMS_FULL } from "../../../battle/babylon/fighterClips";
import type { ModelLibrary } from "../../../battle/babylon/modelLibrary";
import { Readied } from "../../../battle/babylon/readied";
import { STANDING, STANDING_RATES } from "../../../battle/babylon/standing";
import { STEPS_RATE } from "../../../battle/babylon/stride";
import { injuryMeshes } from "../../../battle/injuredFigure";
import { MARKERS_WALKS } from "../../onFoot/bearing";
import { BEARERS_WALKS } from "../../onFoot/carrying";
import type { CampFigure } from "../../road/campLook";
import { OWN_CLIPS, POSES } from "../../road/poses";
import type { Move } from "../laidOver";

/** The pose a figure's hands are closed in round what they hold: the camp's clips leave fingers as this one has them. */
const HANDS_CLOSED = "idle";
/** Rows a second for the clips that need more than others. */
const RATES = new Map([...STANDING_RATES, ...["walk", ARMS_FULL.walking, ...BEARERS_WALKS, ...MARKERS_WALKS].map((clip) => [clip, STEPS_RATE] as const)]);
/** So many of one figure may be seen at once with each move flowing into the next; any more show the move that shows the most. */
const FLOWING = 32;

/** What the moves of a band are made ready for. */
export interface BandMovesFor {
  readonly scene: Scene;
  readonly library: ModelLibrary;
  /** Gives each mesh of a body its material. */
  readonly dress: (mesh: Mesh) => void;
  /** Nobody ever moves, so only how each pose begins is made ready. */
  readonly still: boolean;
}

/**
 * The moves that figures have at hand. Each figure doing each thing is made ready once, for everybody who does it, a
 * little every frame, so the camp never stands still for it.
 */
export class BandMoves {
  private readonly made: BandMovesFor;
  private readonly bodies = new Readied<BakedBody>();
  private readonly work = new BitByBit();
  private isAwaited = false;

  constructor(made: BandMovesFor) {
    this.made = made;
  }

  /** A figure doing one thing: asked for the first time, it starts to load. Null for one that couldn't be made ready. */
  ask(figure: CampFigure, clip: string): BakedBody | "waiting" | null {
    const name = `${figure.body} ${clip}`;
    return this.bodies.ask(name, async () => {
      try {
        const { library } = this.made;
        const [container, lent] = await Promise.all([library.get(figure.body), OWN_CLIPS.has(clip) || !figure.campClips ? null : library.get(figure.campClips)]);
        return await this.work.add(name, this.baked(figure, container, clip, lent));
      } catch (error) {
        console.warn(`${name} couldn't be drawn`, error);
        throw error;
      }
    });
  }

  /** The same, or null until it is there. */
  get(figure: CampFigure, clip: string): BakedBody | null {
    const body = this.ask(figure, clip);
    return body === "waiting" ? null : body;
  }

  /** Whether a figure can do this at all. */
  has(figure: CampFigure, clip: string): boolean {
    return OWN_CLIPS.has(clip) || figure.campClips !== null;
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

  /** Somebody isn't drawn yet, or can't begin what they are to do: more is made ready in the next frame. */
  hurry(): void {
    this.isAwaited = true;
  }

  /** Makes a little more of what was asked for ready, once a frame. */
  goOn(): void {
    this.work.goOn(this.isAwaited ? IN_A_HURRY : ASIDE);
    this.isAwaited = false;
  }

  /** Whether anything is still being made ready. */
  get areComing(): boolean {
    return this.bodies.coming.length > 0;
  }

  private *baked(figure: CampFigure, container: AssetContainer, clip: string, lent: AssetContainer | null): Steps<BakedBody> {
    const { scene, still, dress } = this.made;
    const stands = clip === POSES.stand.clip;
    const body = yield* bakeBody(figure.body, container, scene, new Set(stands ? STANDING : [clip]), {
      lent: lent && { groups: lent.animationGroups, after: HANDS_CLOSED },
      rates: RATES,
      leftOut: injuryMeshes(figure),
      spare: stands && !still ? FLOWING : 0,
      still,
    });
    for (const { mesh } of body.parts) {
      // The same figure doing something else is drawn with instances of its own.
      mesh.makeGeometryUnique();
      dress(mesh);
    }
    return body;
  }
}
