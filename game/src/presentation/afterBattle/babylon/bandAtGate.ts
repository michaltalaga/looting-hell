import type { Vector3 } from "@babylonjs/core";
import type { Fate } from "../../../application/view/viewModel";
import type { CastMember } from "../../camp/babylon/campBand";
import type { Overlay } from "../../camp/babylon/overlay";
import type { CampSetting } from "../../camp/campScene";
import type { CampFigure, CampLook } from "../../camp/road/campLook";
import type { Standing } from "../../camp/road/ground";
import { POSES } from "../../camp/road/poses";
import type { Pose } from "../../camp/road/poses";
import { GateStage } from "../../gate/babylon/gateStage";
import type { GateDrawing, GatePlay } from "../../gate/babylon/gateStage";
import { FIRST_ROW } from "../../gate/gateGround";
import type { AfterBattleView, AfterBattleViewMaker, Fought } from "../afterBattleView";
import { lineUp } from "../lineUp";
import type { LineUp } from "../lineUp";
import { risen, stirring } from "../rising";
import { scarred } from "../scarred";

/** Where the light over the fallen hangs, in metres. */
const LIGHT = { x: -5, z: FIRST_ROW - 10, high: 9 } as const;
/** The room somebody takes to the pointer: how tall they are, in metres, and how wide, as a share of that. */
const TAKES = { lying: { tall: 0.75, wide: 2.6 }, standing: { tall: 1.85, wide: 0.62 } } as const;
/** From this far up, a fallen fighter is as tall to the pointer as somebody standing. */
const UPRIGHT = 0.25;

/** What is known of somebody who fell: since when their fate is awaited, and what it was shown to be. */
interface Downed {
  awaitedAt: number | null;
  shown: { readonly fate: Fate; readonly at: number; readonly from: number } | null;
}

/** Everybody in 3D on the road before the gate of Hell, in the style the camp is drawn in: the fallen lie in front, the others stand behind them. */
export function bandAtGate(drawing: GateDrawing): AfterBattleViewMaker {
  return ({ look }: CampSetting, fought) => new BandAtGate(drawing, look, fought);
}

class BandAtGate implements AfterBattleView, GatePlay {
  readonly opened: Promise<void>;
  readonly onOpen: () => void;
  private readonly look: CampLook;
  private readonly fought: readonly Fought[];
  private readonly stage: GateStage;
  private readonly downed: ReadonlyMap<string, Downed>;
  private line: LineUp = { spots: new Map(), halfWide: 0 };
  private time = 0;

  constructor(drawing: GateDrawing, look: CampLook, fought: readonly Fought[]) {
    this.look = look;
    this.fought = fought;
    this.downed = new Map(fought.filter(({ fell }) => fell).map(({ id }) => [id, { awaitedAt: null, shown: null }]));
    let open = () => {};
    this.opened = new Promise((resolve) => {
      open = resolve;
    });
    this.onOpen = open;
    this.stage = new GateStage(drawing, { look, lamp: LIGHT, className: "after-battle-view", waiting: "Counting heads…" });
    this.stage.begin(this);
    for (const fighter of fought) {
      const figure = look.figureOf(fighter);
      if (figure && fighter.fell) this.stage.band.makeReady(figure, POSES.stand);
    }
    this.lookAtAll();
  }

  get element(): HTMLElement {
    return this.stage.element;
  }

  awaitFate(fighterId: string): void {
    const downed = this.downed.get(fighterId);
    if (!downed || downed.shown) return;
    downed.awaitedAt = this.time;
    this.stage.viewer.lookAtOne(() => this.footOf(fighterId));
  }

  showFate(fighterId: string, fate: Fate): void {
    const downed = this.downed.get(fighterId);
    if (downed && !downed.shown) downed.shown = { fate, at: this.time, from: this.upOf(downed) };
  }

  lookAtAll(): void {
    this.stage.viewer.lookAtAll(this.stage.footOf({ x: 0, z: FIRST_ROW }), () => this.line.halfWide);
  }

  dispose(): void {
    this.stage.dispose();
  }

  cast(seconds: number): readonly CastMember[] {
    this.time += seconds;
    return this.fought.flatMap((fighter) => {
      const { id } = fighter;
      const downed = this.downed.get(id);
      // A wound that marks them for good is part of their fate, so it isn't seen before that is.
      const figure = this.look.figureOf(downed?.shown ? scarred(fighter) : fighter);
      const spot = this.line.spots.get(id);
      if (!figure || !spot) return [];
      const up = downed ? this.upOf(downed) : 1;
      return [{ id, figure, pose: poseUp(up, figure), x: spot.x, z: spot.z, turn: spot.turn * (downed ? 1 - up : 1), height: this.stage.heightAt(spot) }];
    });
  }

  layTags(overlay: Overlay): void {
    for (const { id, tag } of this.fought) {
      const downed = this.downed.get(id);
      const { tall, wide } = downed && this.upOf(downed) < UPRIGHT ? TAKES.lying : TAKES.standing;
      overlay.lay(tag, this.footOf(id), tall, wide);
    }
  }

  resized(): void {
    this.line = lineUp(this.fought.map(({ id, fell, figure }) => ({ id, fell, leads: figure.leader })), this.stage.aspect);
  }

  /** How far somebody who fell is on their way up, from lying to standing. */
  private upOf({ awaitedAt, shown }: Downed): number {
    if (shown) return risen(shown.fate, this.time - shown.at, shown.from);
    return awaitedAt === null ? 0 : stirring(this.time - awaitedAt);
  }

  private footOf(fighterId: string): Vector3 {
    const spot: Standing = this.line.spots.get(fighterId) ?? { x: 0, z: FIRST_ROW, turn: 0 };
    return this.stage.footOf(spot);
  }
}

/** How a figure is held this far on its way up from the ground: a body with no such move falls backwards in time. */
function poseUp(up: number, { campClips }: CampFigure): Pose {
  if (up >= 1) return POSES.stand;
  return campClips ? { clip: "get-up", holds: true, raised: 0, at: up } : { clip: "death", holds: true, raised: 0, at: 1 - up };
}
