// The presentation contract for fighters. Game code talks only to these
// interfaces; a provider (see bakedCrowd.ts, capsuleFighters.ts) decides how
// fighters are drawn and animated. Nothing here depends on the 3D engine.

export type FighterPose = "idle" | "walk" | "run" | "crouch";
export type WeaponKind = "sword" | "gun";

export const FIGHTER_POSES: readonly FighterPose[] = ["idle", "walk", "run", "crouch"];

export interface FighterAppearance {
  team: number;
  weapon: WeaponKind;
}

/** One fighter on screen. */
export interface FighterVisual {
  /** Ground position in metres and heading in radians (0 faces +Z). */
  place(x: number, z: number, yaw: number): void;
  /** The animation to blend towards. */
  setPose(pose: FighterPose): void;
  setSelected(selected: boolean): void;
  dispose(): void;
}

export interface FighterRenderer {
  /** `pickId` is what a tap on this fighter reports back to the game; `pose` is its starting pose. */
  create(appearance: FighterAppearance, pickId: number, pose: FighterPose): FighterVisual;
  /** Advances animation and blending; call once per frame. */
  update(dt: number): void;
  /** The pickId of the fighter under a screen point (CSS pixels), or null. */
  pick(screenX: number, screenY: number): number | null;
  /** Shown to the player when this renderer is a reduced fallback, otherwise null. */
  readonly notice: string | null;
}
