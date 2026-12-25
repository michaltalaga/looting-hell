import type { CampLook } from "./campLook";

/** What is to be seen on a building's plot: the model of its level, that of the level below, which it goes up in place of, and how much of it is up, from 0 to 1. */
export interface BuildingWorks {
  readonly level: number;
  readonly model: string;
  readonly over: string;
  readonly share: number;
}

/** What a building looks like at this level, with this much of it up: a staked-out plot, the building at its level, or one still being put up out of what stood there before. */
export function worksOf(look: CampLook, { id, level, raised }: { readonly id: string; readonly level: number; readonly raised: number }): BuildingWorks {
  const at = (each: number) => (each > 0 ? (look.buildingModel(id, each) ?? look.models.buildingSite) : look.models.emptyPlot);
  return { level, model: at(level), over: at(level - 1), share: level > 0 ? raised : 1 };
}
