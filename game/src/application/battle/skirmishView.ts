import type { SkirmishViewModel } from "./skirmishModel";

/** Where the skirmish screen's panels are drawn. The 3D view reads the battle itself, every frame. */
export interface SkirmishView {
  show(model: SkirmishViewModel): void;
}
