import type { FigureModel } from "../../application/figures";
import type { ImprovementStatus } from "../../application/view/viewModel";
import type { CampArt } from "./campArt";
import type { CampPlan, ScenePoint } from "./campPlan";

/** What the player can pick in the camp, to see it on a card beside the scene. */
export type CampTarget =
  | { readonly kind: "building"; readonly id: string }
  | { readonly kind: "fighter"; readonly id: string }
  | { readonly kind: "hire" }
  | { readonly kind: "coffer" }
  | { readonly kind: "missions" };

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

/** A fighter standing in the camp. */
export interface SceneFighter {
  readonly id: string;
  readonly figure: FigureModel;
  /** Whether they are hurt and miss battles. */
  readonly recovering: boolean;
}

/** What the scene shows now: its buildings, its band, its free places, and what the player picked. */
export interface CampSceneModel {
  readonly buildings: readonly SceneBuilding[];
  readonly band: readonly SceneFighter[];
  /** Places in the band no fighter takes yet: one of them is shown, to hire a fighter into. */
  readonly freePlaces: number;
  readonly selected: CampTarget | null;
}

/** What a scene is drawn from: the art made for the warband's camp, the ground plan, and where the band stands. */
export interface CampSetting {
  readonly art: CampArt;
  readonly plan: CampPlan;
  readonly bandPlaces: (count: number) => readonly ScenePoint[];
}

/**
 * The camp drawn as a scene the player looks at and clicks in, such as a painted picture or a 3D
 * camp: a provider, chosen at the composition root, and switched by the player. It is drawn once and
 * then told what changed, so a 3D scene keeps its state between redraws. Whatever the player picks
 * is reported, and the camp shows its card.
 */
export interface CampScene {
  readonly element: HTMLElement;
  show(model: CampSceneModel): void;
  dispose(): void;
}

/** Makes a camp scene of a kind, which reports what the player picks. */
export type CampSceneMaker = (setting: CampSetting, pick: (target: CampTarget) => void) => CampScene;

/** The same target, whatever object holds it. */
export function isSameTarget(a: CampTarget | null, b: CampTarget | null): boolean {
  if (a === null || b === null) return a === b;
  return a.kind === b.kind && ("id" in a ? a.id : null) === ("id" in b ? b.id : null);
}
