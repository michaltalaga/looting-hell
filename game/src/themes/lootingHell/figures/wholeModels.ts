import type { PartFit } from "../../../domain/model/look";
import { SOCKETS, WHOLE_FIGURE } from "../../../domain/model/look";

/** Where these models are served from. */
const FOLDER = "models/trial";
const SWORD = "models/parts/sword.glb";
const KNIFE = "models/parts/knife.glb";

/** The bone that what a doorkeeper reads hangs from: in the left fist while they read, and out of sight inside their chest at any other time. */
const PAPER = "paper";

/** What somebody holds, by the bone it hangs from. */
interface Held {
  readonly model: string;
  readonly bone: string;
  readonly fit: PartFit;
}

/** Somebody whom no wardrobe dresses, in a model made whole: the meshes it is made of, and what the game puts in its hands. */
export interface WholeModel {
  readonly body: string;
  readonly meshes: readonly string[];
  readonly held?: readonly Held[];
  /** The models of what it bites with, for pictures of its weapons: no hand holds them. */
  readonly ownWeapons?: readonly string[];
}

/** The models of these for one way of drawing them, by the kind of fighter each is. */
export type WholeModels = Readonly<Record<string, WholeModel>>;

/** Hell's creatures (`pipeline/creatures/`), each sculpted once for ordinary 3D and once more for pixel art, as what they hold is. */
const creaturesMadeFor = (look: "smooth" | "pixel"): WholeModels => {
  const folder = `creatures/${look}`;
  const creature = (id: string, ...held: readonly Held[]) => model(`${folder}/${id}`, [WHOLE_FIGURE], held);
  const holding = (thing: string, roll = 0, bone: string = SOCKETS.rightHand) => heldIn(bone, `${FOLDER}/${folder}/held/${thing}.glb`, roll);
  return {
    flayer: creature("flayer", holding("flaying-blade")),
    doorkeeper: creature("doorkeeper", holding("great-halberd", -90), holding("permit", 0, PAPER)),
    hellhound: biting(creature("hellhound"), "jaws"),
    cur: biting(creature("cur"), "jaws"),
  };
};
/** The figures made for ordinary 3D from the start, drawn in every look; what each holds is part of its model. */
const IN_EVERY_LOOK: WholeModels = {
  "peasant-woman": model("peasant-woman", ["Wiesniaczka"]),
};

/** All of them as made for pixel art, light and blocky; what each holds is part of its model, or sculpted with it. */
export const WHOLE_FOR_PIXELS: WholeModels = {
  ...IN_EVERY_LOOK,
  ...creaturesMadeFor("pixel"),
  "three-armed-man": model("three-armed-man", ["Human_Body", "Sword", "Dagger", "Shield"]),
  worm: biting(model("worm", ["Worm_Body", "Mound"]), "maw"),
  dog: biting(model("dog", ["Dog_Body"]), "jaws"),
};
/** The same ones sculpted in code for ordinary 3D (`pipeline/trial/sculpt/`), with the game's own weapons in their hands. */
export const WHOLE_FOR_3D: WholeModels = {
  ...IN_EVERY_LOOK,
  ...creaturesMadeFor("smooth"),
  "three-armed-man": model("sculpted/three-armed-man", ["Human_Body", "Shield"], [heldIn(SOCKETS.rightHand, SWORD, -14), heldIn("socket_hand_r2", KNIFE, 76)]),
  worm: biting(model("sculpted/worm", ["Worm_Body", "Mound"]), "maw"),
  dog: biting(model("sculpted/dog", ["Dog_Body"]), "jaws"),
};

function model(file: string, meshes: readonly string[], held: readonly Held[] = []): WholeModel {
  return { body: `${FOLDER}/${file}.glb`, meshes, held };
}

/** Whoever fights with its mouth, which is sculpted once more by itself, for pixel art alone, as only its icon shows it. */
function biting(creature: WholeModel, mouth: "jaws" | "maw"): WholeModel {
  return { ...creature, ownWeapons: [`${FOLDER}/creatures/pixel/held/${mouth}.glb`] };
}

/** A weapon in a hand, its edge turned this many degrees round its own length. */
function heldIn(bone: string, weapon: string, roll: number): Held {
  return { model: weapon, bone, fit: { turn: { x: 0, y: roll, z: 0 }, offset: { x: 0, y: 0, z: 0 } } };
}
