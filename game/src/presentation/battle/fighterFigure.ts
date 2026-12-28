import type { FighterLook, InjuryMark, PartFit } from "../../domain/model/look";
import type { ModelUrl } from "./modelCatalogue";

/** A head part's place in a look for a fighter with no head at all. */
export const HEADLESS = "headless";
/** The bone that hangs at the middle of the back. */
export const SOCKET_BACK = "socket_back";
/** The bone each slot of a look hangs its part at, as the pipeline's bodies name them. */
const SLOT_BONES = [
  ["head", "socket_head"],
  ["hat", "socket_head"],
  ["rightHand", "socket_hand_r"],
  ["leftHand", "socket_hand_l"],
  ["back", SOCKET_BACK],
] as const;
/** The body's meshes coloured with its skin. */
const SKIN_MESHES = ["body", "head", "stump"];
/** The skin a layer of clothing covers is a mesh of its own, named after the layer: drawn only where that layer isn't worn. */
const skinUnder = (layer: string) => `body-under-${layer}`;

/** A part's model held at a bone of the body, placed there by its fit (none: as the model is). */
export interface HeldPart {
  readonly model: string;
  readonly bone: string;
  readonly fit: PartFit | null;
  /** How it is drawn bigger than made; none: as made. */
  readonly grown?: PartGrowth;
  /** It is what the weapon shoots, such as an arrow: there only while a move has it in the hand or on the weapon. */
  readonly loaded?: boolean;
  /** It is something heavy borne on the back: laid against whatever the body wears there, and strapped on. */
  readonly borne?: boolean;
}

/** How a part is drawn bigger than made: this many times, but no longer than `longest` metres for it, or a long weapon would reach past the fighter it strikes. */
export interface PartGrowth {
  readonly times: number;
  readonly longest: number;
}

/** What a wound knocks out of a body: its colour, and whether it is wet, so that it splashes where it falls. */
export interface Spillage {
  readonly colour: string;
  readonly wet: boolean;
}

/** What most fighters spill. */
export const BLOOD: Spillage = { colour: "#a3161c", wet: true };

/** What is drawn for a fighter: its body's model, which of its meshes show and in what colours, and the parts it holds. */
export interface FighterFigure {
  readonly body: string;
  readonly show: readonly string[];
  readonly tints: Readonly<Record<string, string>>;
  readonly held: readonly HeldPart[];
  /** What flies off it when it is wounded; none: blood. */
  readonly spills?: Spillage;
  /** How its model can show each lasting injury, by the injury's id (`injured` in `injuredFigure.ts` has it do so); none: it shows none. */
  readonly marks?: Readonly<Record<string, InjuryMark>>;
  /** The lasting injuries it shows; none: it is whole. */
  readonly injuries?: readonly string[];
  /** The eyes it lost, as its model counts the two, for a look that draws eyes itself; none: it has both. */
  readonly lostEyes?: readonly number[];
}

/** What a wound knocks out of this figure. */
export const spillageOf = (figure: FighterFigure | null): Spillage => figure?.spills ?? BLOOD;

/** The figure with this thing strapped to its back. */
export function bearing(figure: FighterFigure, model: string): FighterFigure {
  return { ...figure, held: [...figure.held, { model, bone: SOCKET_BACK, fit: null, borne: true }] };
}

/** A look as models: null while its body has no model yet. Parts without a model are left out. */
export function figureOf(look: FighterLook, modelUrl: ModelUrl, fitOf: (partId: string) => PartFit | null): FighterFigure | null {
  const body = modelUrl("bodies", look.body);
  if (!body) return null;
  const worn = Object.entries(look.clothes).filter((entry): entry is [string, string] => typeof entry[1] === "string");
  const bareSkin = Object.entries(look.clothes).filter(([, colour]) => colour === null).map(([layer]) => skinUnder(layer));
  const ownHead = look.head === null;
  return {
    body,
    show: ["body", ...bareSkin, ...worn.map(([layer]) => layer), ...(ownHead ? ["head", "eyes"] : ["stump"])],
    tints: Object.fromEntries([...[...SKIN_MESHES, ...bareSkin].map((mesh) => [mesh, look.skin]), ...worn]),
    held: heldParts(look, modelUrl, fitOf),
  };
}

/** The parts a look wears and holds, those that have a model. */
export function heldParts(look: FighterLook, modelUrl: ModelUrl, fitOf: (partId: string) => PartFit | null): readonly HeldPart[] {
  return SLOT_BONES.flatMap(([slot, bone]): HeldPart[] => {
    const partId = look[slot];
    const model = partId && partId !== HEADLESS ? modelUrl("parts", partId) : null;
    return model && partId ? [{ model, bone, fit: fitOf(partId) }] : [];
  });
}
