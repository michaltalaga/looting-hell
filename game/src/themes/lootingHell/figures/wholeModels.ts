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

type Look = "smooth" | "pixel";
/** One of hell's creatures (`pipeline/creatures/`), as made for pixel art, or for ordinary 3D. */
const creature = (look: Look, id: string, ...held: readonly Held[]): WholeModel => model(`creatures/${look}/${id}`, [WHOLE_FIGURE], held);
/** What such a creature holds, made for the same. */
const holding = (look: Look, thing: string, roll = 0, bone: string = SOCKETS.rightHand): Held => heldIn(bone, `${FOLDER}/creatures/${look}/held/${thing}.glb`, roll);
/** Those that were made for both, before ordinary 3D was put away. */
const madeForBoth = (look: Look): WholeModels => ({
  flayer: creature(look, "flayer", holding(look, "flaying-blade")),
  doorkeeper: creature(look, "doorkeeper", holding(look, "great-halberd", -90), holding(look, "permit", 0, PAPER)),
  hellhound: biting(creature(look, "hellhound"), "jaws"),
  cur: biting(creature(look, "cur"), "jaws"),
});
/** The figures made for ordinary 3D from the start, drawn in every look; what each holds is part of its model. */
const IN_EVERY_LOOK: WholeModels = {
  "peasant-woman": model("peasant-woman", ["Wiesniaczka"]),
};

/** All of them as made for pixel art, light and blocky; what each holds is part of its model, or sculpted with it. A new one is a line here, and nowhere else. */
export const WHOLE_FOR_PIXELS: WholeModels = {
  ...IN_EVERY_LOOK,
  ...madeForBoth("pixel"),
  "three-armed-man": model("three-armed-man", ["Human_Body", "Sword", "Dagger", "Shield"]),
  worm: biting(model("worm", ["Worm_Body", "Mound"]), "maw"),
  dog: biting(model("dog", ["Dog_Body"]), "jaws"),
};
/** Those of them that there are for ordinary 3D, sculpted in code (`pipeline/trial/sculpt/`), with the game's own weapons in their hands. */
export const WHOLE_FOR_3D: WholeModels = {
  ...IN_EVERY_LOOK,
  ...madeForBoth("smooth"),
  "three-armed-man": model("sculpted/three-armed-man", ["Human_Body", "Shield"], [heldIn(SOCKETS.rightHand, SWORD, -14), heldIn("socket_hand_r2", KNIFE, 76)]),
  worm: biting(model("sculpted/worm", ["Worm_Body", "Mound"]), "maw"),
  dog: biting(model("sculpted/dog", ["Dog_Body"]), "jaws"),
};

function model(file: string, meshes: readonly string[], held: readonly Held[] = []): WholeModel {
  return { body: `${FOLDER}/${file}.glb`, meshes, held };
}

/** Whoever fights with its mouth, which is sculpted once more by itself, for pixel art alone, as only its icon shows it. */
function biting(whole: WholeModel, mouth: "jaws" | "maw"): WholeModel {
  return { ...whole, ownWeapons: [`${FOLDER}/creatures/pixel/held/${mouth}.glb`] };
}

/** A weapon in a hand, its edge turned this many degrees round its own length. */
function heldIn(bone: string, weapon: string, roll: number): Held {
  return { model: weapon, bone, fit: { turn: { x: 0, y: roll, z: 0 }, offset: { x: 0, y: 0, z: 0 } } };
}
