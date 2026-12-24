import type { FighterFigure, HeldPart, Spillage } from "./fighterFigure";

/** Where the trial battle's models are served from. */
const FOLDER = "models/trial";
const SWORD = "models/parts/sword.glb";
const KNIFE = "models/parts/knife.glb";
/** What comes off those who are all bones: no blood, but splinters. */
const SPLINTERS: Spillage = { colour: "#c9bb97", wet: false };

/** A model on trial: its file, the meshes it is made of, and what the game puts in its hands. */
interface TrialModel {
  readonly file: string;
  readonly meshes: readonly string[];
  readonly held?: readonly HeldPart[];
  readonly spills?: Spillage;
}

/** Hell's creatures (`pipeline/creatures/`), each sculpted once for ordinary 3D and once more for pixel art, as what they hold is. */
const creaturesMadeFor = (look: "smooth" | "pixel"): Readonly<Record<string, TrialModel>> => {
  const folder = `creatures/${look}`;
  const creature = (id: string, weapon?: string): TrialModel => ({ file: `${folder}/${id}`, meshes: ["fighter"], ...(weapon ? { held: [heldIn("socket_hand_r", `${FOLDER}/${folder}/held/${weapon}.glb`, 0)] } : {}) });
  return {
    "nailed-skeleton": { ...creature("nailed-skeleton", "notched-sword"), spills: SPLINTERS },
    flayer: creature("flayer", "flaying-blade"),
    hellhound: creature("hellhound"),
  };
};
/** The figures made for ordinary 3D from the start, drawn in every look; what each holds is part of its model. */
const IN_EVERY_LOOK: Readonly<Record<string, TrialModel>> = {
  "peasant-woman": { file: "peasant-woman", meshes: ["Wiesniaczka"] },
  skeleton: { file: "skeleton", meshes: ["Skeleton"], spills: SPLINTERS },
};
/** The others as made for pixel art, light and blocky; what each holds is part of its model, or sculpted with it. */
const FOR_PIXELS: Readonly<Record<string, TrialModel>> = {
  ...IN_EVERY_LOOK,
  ...creaturesMadeFor("pixel"),
  "three-armed-man": { file: "three-armed-man", meshes: ["Human_Body", "Sword", "Dagger", "Shield"] },
  worm: { file: "worm", meshes: ["Worm_Body", "Mound"] },
  dog: { file: "dog", meshes: ["Dog_Body"] },
  "skeleton-swordsman": { file: "skeleton-swordsman", meshes: ["Skeleton_Body", "Sword", "Shield"], spills: SPLINTERS },
};
/** The same ones sculpted in code for ordinary 3D (`pipeline/trial/sculpt/`), with the game's own weapons in their hands. */
const FOR_3D: Readonly<Record<string, TrialModel>> = {
  ...IN_EVERY_LOOK,
  ...creaturesMadeFor("smooth"),
  "three-armed-man": { file: "sculpted/three-armed-man", meshes: ["Human_Body", "Shield"], held: [heldIn("socket_hand_r", SWORD, -14), heldIn("socket_hand_r2", KNIFE, 76)] },
  worm: { file: "sculpted/worm", meshes: ["Worm_Body", "Mound"] },
  dog: { file: "sculpted/dog", meshes: ["Dog_Body"] },
  "skeleton-swordsman": { file: "sculpted/skeleton-swordsman", meshes: ["Skeleton_Body", "Shield"], held: [heldIn("socket_hand_r", SWORD, 90)], spills: SPLINTERS },
};

/** What a kind of fighter is drawn as in the trial battle: its own model, as made; null for a kind without one. */
export type TrialFigures = (recruitId: string) => FighterFigure | null;

export const trialFiguresForPixels: TrialFigures = figuresFrom(FOR_PIXELS);
export const trialFiguresFor3D: TrialFigures = figuresFrom(FOR_3D);

/** The first of these that knows a kind says what it is drawn as. */
export function firstOf(...sources: readonly TrialFigures[]): TrialFigures {
  return (recruitId) => sources.reduce<FighterFigure | null>((found, figures) => found ?? figures(recruitId), null);
}

function figuresFrom(models: Readonly<Record<string, TrialModel>>): TrialFigures {
  // Made once: the battle works out how far each figure reaches, and keeps that by the figure.
  const figures = new Map(Object.entries(models).map(([kind, { file, meshes, held = [], spills }]): [string, FighterFigure] => [kind, { body: `${FOLDER}/${file}.glb`, show: meshes, tints: {}, held, ...(spills ? { spills } : {}) }]));
  return (recruitId) => figures.get(recruitId) ?? null;
}

/** A weapon in a hand, its edge turned this many degrees round its own length. */
function heldIn(bone: string, model: string, roll: number): HeldPart {
  return { model, bone, fit: { turn: { x: 0, y: roll, z: 0 }, offset: { x: 0, y: 0, z: 0 } } };
}
