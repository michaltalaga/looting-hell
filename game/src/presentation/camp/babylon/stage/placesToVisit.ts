import { Vector3 } from "@babylonjs/core";
import { buildingOf } from "../../campScene";
import type { CampTarget } from "../../campScene";
import type { Standing as Stood } from "../../road/ground";
import { plankCorners } from "../../road/missionBoard";
import type { Standing } from "../onlooker";

/** What the missions' board goes by among what the viewer comes up to; buildings go by their own ids, which have no space in them. */
export const MISSION_BOARD = "mission board";

/** What something that is picked goes by among what the viewer comes up to; null for what they don't. */
export function visitedAs(target: CampTarget): string | null {
  return target.kind === "missions" ? MISSION_BOARD : buildingOf(target);
}

/** The corners of the planks of a board that stands on ground so high. */
export function planksOf(board: Stood, ground: number): readonly Vector3[] {
  return plankCorners(board).map(({ x, y, z }) => new Vector3(x, ground + y, z));
}

/** All that the viewer comes up to in a camp: its buildings, and the missions' board as one more of them, which is never worked on. */
export class PlacesToVisit implements Standing {
  private readonly buildings: Standing;
  private readonly planks: readonly Vector3[];

  /** `planks`: the corners of the board's; none where there is no board. */
  constructor(buildings: Standing, planks: readonly Vector3[]) {
    this.buildings = buildings;
    this.planks = planks;
  }

  cornersOf(id: string): readonly Vector3[] {
    return id === MISSION_BOARD ? this.planks : this.buildings.cornersOf(id);
  }

  topOf(id: string): number | null {
    return id === MISSION_BOARD ? Math.max(...this.planks.map(({ y }) => y)) : this.buildings.topOf(id);
  }

  isBusy(id: string): boolean {
    return id !== MISSION_BOARD && this.buildings.isBusy(id);
  }
}
