import { fractionOf } from "../../battle/fraction";
import type { CampLook } from "./campLook";
import { besideOf } from "./ground";
import type { Beside, Standing } from "./ground";
import type { Iron } from "./poses";

/** Where the blows of whoever stands at an anvil fall, as the move itself has it (`pipeline/handling/smithy.py`), and how they see what lies there. */
const STRUCK: Beside = { x: -0.02, out: 0.72, turn: 180 };
/** How high an anvil's face is over the ground, in metres: what lies on it stands there. */
export const ANVIL_HIGH = 0.82;

/** Somebody at an anvil. */
interface Hammerer extends Standing {
  readonly id: string;
  /** How high the ground is that they stand on. */
  readonly height: number;
}

/** The piece of iron somebody beats, and where it lies: under their hammer, its tongs in their other hand. Which it is of those there are is their own `chance`, from 0 to 1. Null where there are none. */
export function anvilWork({ id, height, ...at }: Hammerer, iron: Iron, { anvilWork: { [iron]: pieces } }: Pick<CampLook, "anvilWork">, chance: number): (Standing & { readonly model: string; readonly height: number }) | null {
  const model = pieces[Math.floor(((fractionOf(id) + chance) % 1) * pieces.length)];
  return model === undefined ? null : { ...besideOf(at, STRUCK), model, height: height + ANVIL_HIGH };
}
