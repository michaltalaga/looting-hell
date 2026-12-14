import type { AbstractMesh } from "@babylonjs/core";

/** Lets Babylon presentation providers register shadow casters with the quality system. */
export interface CasterHooks {
  /** `moving` casters are left out of shadow maps that are drawn only once. */
  addCaster(mesh: AbstractMesh, moving?: boolean): void;
  removeCaster(mesh: AbstractMesh): void;
}
