import type { FighterFigure } from "../../battle/fighterFigure";
import type { BuildingLife, Gathering, Scenery } from "./gathering";

/** Which of the wardrobe's bodies a figure is dressed on: each plays clips made for its bones. */
export type Build = "woman" | "man" | "skeleton";

/** A fighter type as it is drawn in camp. */
export interface CampFigure extends FighterFigure {
  readonly build: Build;
}

/** What one warband's camp is made of. Every model is an address the page can read. */
export interface CampLook {
  /** Where the band gathers. */
  readonly gathering: Gathering;
  /** What stands along the road, whoever's camp it is. */
  readonly roadside: readonly Scenery[];
  /** The models every camp has: the gate at the road's end, the bridge, a bed, a plot nobody built on, and one being built on. */
  readonly models: Readonly<Record<"gate" | "bridge" | "bed" | "emptyPlot" | "buildingSite", string>>;
  /** What fighters do in camp, played on each build's bones. */
  readonly clips: Readonly<Record<Build, string>>;
  /** Where a piece of scenery's model is. */
  readonly sceneryModel: (model: string) => string;
  /** A building's model at a level, or null where none was made. */
  buildingModel(buildingId: string, level: number): string | null;
  /** What goes on at a building. */
  lifeAt(buildingId: string): BuildingLife;
  /** A fighter type's figure, or null while it has none. */
  figureOf(recruitId: string): CampFigure | null;
}

/** Where the camp finds what a warband's camp is made of, by its type's id. */
export interface CampLooks {
  lookFor(warbandType: string): CampLook;
}
