import type { TacticalViewModel } from "./tacticalViewModel";

/** Where the turn-based battle's panels are drawn. The 3D view reads the battle itself, every frame. */
export interface TacticalView {
  show(model: TacticalViewModel): void;
}
