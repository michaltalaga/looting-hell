import type { FighterFigure } from "./fighterFigure";

/** Where the trial battle's models are served from. */
const FOLDER = "models/trial";
/** The meshes each kind of fighter's model is made of; what it holds is part of its model. */
const MESHES: Readonly<Record<string, readonly string[]>> = {
  "peasant-woman": ["Wiesniaczka"],
  skeleton: ["Skeleton"],
  "three-armed-man": ["Human_Body", "Sword", "Dagger", "Shield"],
  worm: ["Worm_Body", "Mound"],
  dog: ["Dog_Body"],
  "skeleton-swordsman": ["Skeleton_Body", "Sword", "Shield"],
};

/** What a kind of fighter is drawn as in the trial battle, whatever the look: its own model, as made; null for a kind without one. */
export function trialFigureOf(recruitId: string): FighterFigure | null {
  const show = MESHES[recruitId];
  return show ? { body: `${FOLDER}/${recruitId}.glb`, show, tints: {}, held: [] } : null;
}
