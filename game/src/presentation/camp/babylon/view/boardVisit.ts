import type { Camera, Matrix, Vector3 } from "@babylonjs/core";
import type { Corners } from "../../../dom/board/missionBoardView";
import type { SheetsOver, StandingBoard } from "../../campScene";
import { missionBoardOf } from "../../road/gathering";
import type { Gathering } from "../../road/gathering";
import { readingSpot } from "../../road/missionBoard";
import type { CampStage } from "../campStage";
import { lookOf, seenBy } from "../overlay";
import { groundUnderfoot } from "../roadLand";
import { MISSION_BOARD } from "../stage/placesToVisit";

/** The viewer before the mission board, on the way there or on the way back. */
interface Visit {
  readonly sheets: SheetsOver;
  readonly atOnce: boolean;
  readonly come: () => void;
  /** Says that they are back on the road; null until they leave the board. */
  readonly back: (() => void) | null;
}

/** What a visit to the board needs of the camp around it. */
export interface VisitHost {
  /** What shows the picture. */
  readonly view: HTMLElement;
  readonly gathering: Gathering;
  readonly stage: () => CampStage | null;
  /** How many missions hang on the board. */
  readonly missions: () => number;
  /** Whether the player sees the camp yet. */
  readonly isSeen: () => boolean;
  /** Called as the viewer sets off for the board. */
  readonly setsOff: () => void;
  /** Has the player steer the viewer over something laid over the picture too, as over the picture itself. */
  readonly steersOver: (element: HTMLElement) => void;
}

/**
 * The mission board standing in the camp, where the missions laid over the picture are read. The viewer is taken up to it and
 * back as to any building; the last of the way brings them right behind those sheets, where they stay until they leave.
 */
export class BoardVisit implements StandingBoard {
  private readonly host: VisitHost;
  private visit: Visit | null = null;
  /** The camp they have come up to the board in: the board of one drawn anew is another. */
  private cameUpIn: CampStage | null = null;

  constructor(host: VisitHost) {
    this.host = host;
  }

  /** Whether the viewer goes to the board or stands before it: nothing brings them nearer to it then. */
  get isReading(): boolean {
    return this.visit !== null && this.visit.back === null;
  }

  comeUp(sheets: SheetsOver, atOnce: boolean): Promise<void> {
    this.host.setsOff();
    this.host.steersOver(sheets.element);
    this.visit?.back?.();
    this.cameUpIn = null;
    return new Promise((come) => {
      this.visit = { sheets, atOnce, come, back: null };
    });
  }

  goBack(atOnce: boolean): Promise<void> {
    const stage = this.host.stage();
    stage?.onlooker.leave();
    stage?.camera.letBack(atOnce);
    return new Promise((back) => {
      if (this.visit) this.visit = { ...this.visit, back };
      else back();
      if (atOnce) this.end();
    });
  }

  /** The player has steered the viewer elsewhere: whoever was at the board leaves it. */
  steeredAway(): void {
    if (this.isReading) this.visit?.sheets.leave();
  }

  /** Nobody looks any more: whoever was on their way back is there. */
  rest(): void {
    if (this.visit?.back) this.end();
  }

  /** Keeps the viewer who came to read the missions before the board, and says once they are there. */
  lead(stage: CampStage): void {
    const { visit } = this;
    const { view, gathering, missions, isSeen } = this.host;
    const standing = missionBoardOf(gathering);
    if (!visit || visit.back || !standing) return;
    const size = { wide: view.clientWidth, high: view.clientHeight };
    if (size.wide === 0) return;
    if (this.cameUpIn !== stage) stage.onlooker.visit(MISSION_BOARD);
    this.cameUpIn = stage;
    stage.camera.lead(readingSpot(standing, groundUnderfoot(stage.plan, standing), missions(), visit.sheets.room(), size, stage.camera.camera.fov), visit.atOnce);
    if (stage.camera.atSpot && isSeen()) visit.come();
  }

  /** Has the sheets laid over the picture follow the board's own, which are seen only until those hide them. */
  laySheets(stage: CampStage): void {
    const { visit } = this;
    if (!visit) return;
    const { way, camera, fromSpot } = stage.camera;
    const [now, close] = [this.cornersSeen(camera, lookOf(camera)), this.cornersSeen(camera, fromSpot)];
    const nailed = (stage.sheets?.corners ?? []).flatMap((corners) => {
      const last = close(corners);
      return last ? [{ now: now(corners), close: last }] : [];
    });
    stage.sheets?.setShown(!visit.sheets.follow(nailed, way));
    if (visit.back && way === 0) this.end();
  }

  /** Finds where in the view the corners of something are seen, or null while any of them isn't before the viewer. */
  private cornersSeen(camera: Camera, look: Matrix): (corners: readonly Vector3[]) => Corners | null {
    const seen = seenBy(camera, look, this.host.view.clientWidth, this.host.view.clientHeight);
    return (corners) => {
      const points = corners.map(seen);
      return points.includes(null) ? null : (points as unknown as Corners);
    };
  }

  /** The viewer is back on the road, or no longer looks. */
  private end(): void {
    this.visit?.back?.();
    this.visit = null;
    this.host.stage()?.sheets?.setShown(true);
  }
}
