import type { FighterLook, InjuryMark, PartFit } from "../../domain/model/look";
import type { ModelUrl } from "./modelCatalogue";

/** A head part's place in a look for a fighter with no head at all. */
export const HEADLESS = "headless";
/** The bone that hangs at the middle of the back. */
export const SOCKET_BACK = "socket_back";
/** The bone of the hand that whatever takes both hands hangs from. */
export const SOCKET_HAND = "socket_hand_r";
/** The bones that hands hold things by. */
const HANDS = /^socket_hand/;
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
  /** It isn't held as it is made to be, but laid against the body and whatever that wears; none: it is held. */
  readonly fitted?: Fitted;
  /** Its front looks back at whoever has their arms round it, so that it looks out of the place they set it into; none: ahead, as they do. */
  readonly turned?: boolean;
}

/** How something is laid against a body: worn on its back as a pack is, strapped to that, slung across it while the hands are needed, before the chest with both arms round it, or level on the end of a pole it bears upright. */
export type Fitted = "worn" | "strapped" | "slung" | "hugged" | "aloft";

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
  /** The models of what it strikes with that is part of its body, such as jaws: only for pictures of its weapons, as its body has them already; none: it has only what it holds. */
  readonly ownWeapons?: readonly string[];
  /** What flies off it when it is wounded; none: blood. */
  readonly spills?: Spillage;
  /** How its model can show each lasting injury, by the injury's id (`injured` in `injuredFigure.ts` has it do so); none: it shows none. */
  readonly marks?: Readonly<Record<string, InjuryMark>>;
  /** The lasting injuries it shows; none: it is whole. */
  readonly injuries?: readonly string[];
  /** The address of the moves it has with both arms full; none: it can carry nothing in them. */
  readonly armsFullMoves?: string;
  /** Both its arms are round something. */
  readonly armsFull?: boolean;
  /** The eyes it lost, as its model counts the two, for a look that draws eyes itself; none: it has both. */
  readonly lostEyes?: readonly number[];
}

/** What a wound knocks out of this figure. */
export const spillageOf = (figure: FighterFigure | null): Spillage => figure?.spills ?? BLOOD;

/** The figure with this thing strapped to its back. */
export const bearing = <Figure extends FighterFigure>(figure: Figure, model: string): Figure => onBack(figure, model, "strapped");

/** The figure with this pack on its back, under whatever else is there. */
export const wearingPack = <Figure extends FighterFigure>(figure: Figure, model: string): Figure => onBack(figure, model, "worn");

const onBack = <Figure extends FighterFigure>(figure: Figure, model: string, fitted: Fitted): Figure => ({ ...figure, held: [...figure.held, { model, bone: SOCKET_BACK, fit: null, fitted }] });

/** The figure with both arms round this thing, and on its back what they held; one that can't do so has the thing strapped on. */
export const hugging = (figure: FighterFigure, model: string): FighterFigure => (figure.armsFullMoves ? inBothArms(figure, model) : bearing(figure, model));

/** The figure with both arms round this thing, whatever moves it has for that, and on its back what they held. */
export function inBothArms(figure: FighterFigure, model: string, turned = false): FighterFigure {
  const [inHand, elsewhere] = [figure.held.filter(({ bone }) => HANDS.test(bone)), figure.held.filter(({ bone }) => !HANDS.test(bone))];
  const slung = inHand.filter(({ loaded }) => !loaded).map((part): HeldPart => ({ ...part, bone: SOCKET_BACK, fitted: "slung" }));
  return { ...figure, armsFull: true, held: [...elsewhere, ...slung, { model, bone: SOCKET_HAND, fit: null, fitted: "hugged", ...(turned && { turned }) }] };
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
