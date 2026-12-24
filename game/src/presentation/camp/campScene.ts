import type { FigureModel } from "../../application/figures";
import type { ImprovementStatus } from "../../application/view/viewModel";
import type { CampLook } from "./road/campLook";

/** What the player can pick in the camp: the missions are a way out of it, and everything else shows its card beside the scene. */
export type CampTarget =
  | { readonly kind: "building"; readonly id: string }
  | { readonly kind: "fighter"; readonly id: string }
  | { readonly kind: "hire" }
  | { readonly kind: "missions" }
  | { readonly kind: "coffer" };

/** A building as the scene shows it: built or not, and how far. */
export interface SceneBuilding {
  readonly id: string;
  readonly name: string;
  readonly kindName: string;
  readonly status: ImprovementStatus;
  readonly level: number;
  readonly maxLevel: number;
  /** Its level in words, such as "Not built" or "Level 1 of 3". */
  readonly levelLabel: string;
}

/** A fighter of the band, as a scene shows them. */
export interface SceneFighter {
  readonly id: string;
  readonly recruitId: string;
  readonly figure: FigureModel;
  /** Whether they are hurt and miss battles. */
  readonly recovering: boolean;
  /** Whether they wait for wages the band couldn't pay. */
  readonly owed: boolean;
  readonly level: string;
  /** What is wrong with them; nothing for somebody unhurt. */
  readonly wounds: readonly string[];
}

/** What the scene shows now: its buildings, its band, its free places, and what the player picked. */
export interface CampSceneModel {
  readonly buildings: readonly SceneBuilding[];
  readonly band: readonly SceneFighter[];
  /** Places in the band no fighter takes yet: one of them is shown, to hire a fighter into. */
  readonly freePlaces: number;
  readonly selected: CampTarget | null;
}

/** Whether whoever asked for a picture still has a place for it. */
export type Wanted = () => boolean;

/** Pictures of the camp's models, each taken the first time it is asked for; null where one can't be, or isn't wanted any more by the time its turn comes. */
export interface CampPictures {
  /** A fighter head to toe, with what they carry; a wounded one shows it. */
  fighter(look: CampLook, recruitId: string, wounded: boolean, wanted: Wanted): Promise<string | null>;
  building(look: CampLook, building: Pick<SceneBuilding, "id" | "level" | "status">, wanted: Wanted): Promise<string | null>;
}

/** What a scene is drawn from: what the warband's camp is made of, and pictures of it. */
export interface CampSetting {
  readonly look: CampLook;
  readonly pictures: CampPictures;
}

/**
 * One way of looking at the camp, such as the camp itself in 3D or the whole band side by side: a
 * provider, chosen at the composition root, and switched by the player. It is made once and then told
 * what changed. Whatever the player picks is reported, and the camp shows its card.
 */
export interface CampScene {
  readonly element: HTMLElement;
  show(model: CampSceneModel): void;
  /** Whether the player looks at it now: put away, it rests until it is looked at again. */
  setShown(shown: boolean): void;
  /** What is picked when the player turns to this view and there is room for its card beside it: what they had picked, if this view shows it. */
  opensOn(model: CampSceneModel): CampTarget | null;
  dispose(): void;
}

/** Makes a camp scene of a kind, which reports what the player picks. */
export type CampSceneMaker = (setting: CampSetting, pick: (target: CampTarget) => void) => CampScene;

/** The same target, whatever object holds it. */
export function isSameTarget(a: CampTarget | null, b: CampTarget | null): boolean {
  if (a === null || b === null) return a === b;
  return a.kind === b.kind && ("id" in a ? a.id : null) === ("id" in b ? b.id : null);
}

/** The model of a building as it stands: a staked-out plot, a building site, or the building at its level. */
export function modelOfBuilding(look: CampLook, { id, level, status }: Pick<SceneBuilding, "id" | "level" | "status">): string {
  if (level === 0) return look.models.emptyPlot;
  // Being raised, it still looks as it did; the first time, there is only a frame to see.
  const standing = status === "building" ? level - 1 : level;
  return (standing > 0 ? look.buildingModel(id, standing) : null) ?? look.models.buildingSite;
}
