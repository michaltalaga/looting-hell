import type { Area, Point } from "../battle/point";
import type { FirstSight, HouseLook, Mood, PropLook, Soil, StoreyLook } from "./scenery";

/**
 * The content battlefields are made from: props (houses, trees, lamps) and terrain types that say
 * which props a board holds and how they are laid out. Both are data, edited in the content editor.
 */

/** How much a prop hides a fighter behind it. */
export type Cover = "none" | "light" | "heavy";

/** The ground a prop stands on, where that is less than all it covers: a tree's trunk, a lantern's post. In metres. */
export interface PropFooting {
  readonly width: number;
  readonly depth: number;
  /** To the right of the footprint's middle, as seen from the prop's front. */
  readonly right: number;
  /** Toward the prop's front from the footprint's middle. */
  readonly front: number;
}

/** What a part of a house's walls is: a stretch of the wall itself, or what stands in an opening in it. */
export type WallKind = "wall" | "window" | "door";

/** A part of a house's walls, and the ground it takes. Together they go all the way round it, and between its rooms. */
export interface WallPart extends PropFooting {
  readonly kind: WallKind;
  /** Which way its outer side looks, in degrees clockwise seen from above; 0 is the house's front. */
  readonly turn: number;
}

/** A corner of a house's floor: how far to its right and toward its front it is from its middle. */
export type HouseCorner = Pick<PropFooting, "right" | "front">;

/** Something that stands in a house, in people's way: they walk round it, and see over it unless it is higher than they are. */
export interface HouseFurniture extends PropFooting {
  readonly height: number;
  /** Which way it is turned, in degrees clockwise seen from above. */
  readonly turn: number;
}

/** Another storey of a house than the one on the ground, right over or under it. */
export interface HouseStorey extends StoreyLook {
  readonly walls: readonly WallPart[];
}

/** Stairs in a house, two cells long, which lead up a storey. */
export interface HouseStairs extends PropFooting {
  /** The storey they begin on. */
  readonly from: number;
  /** Which way they lead up, in degrees clockwise seen from above; 0 is toward the house's front. */
  readonly turn: number;
}

/** A house fighters go into. Where a battle is fought on hexes, each of its doors and windows lies in the middle of the side that two cells share, and its stairs lie along a row of cells. */
export interface PropHouse extends HouseLook {
  /** The walls of the storey on the ground. */
  readonly walls: readonly WallPart[];
  /** The corners of its floor, in order round it, where that is no rectangle: such a house stands only where a battle has no hexes, and its model has a floor of its own. */
  readonly outline?: readonly HouseCorner[];
  readonly furniture?: readonly HouseFurniture[];
  /** Its other storeys, where it has more than the one on the ground. */
  readonly storeys?: readonly HouseStorey[];
  readonly stairs?: readonly HouseStairs[];
}

/** A loot that may lie in a house: how likely, beside the others there, and how much of it, where that is more than one, such as the coins in a chest. */
export interface HouseholdGood {
  readonly loot: string;
  readonly weight: number;
  readonly amount?: CountRange;
}

/** What those who live in a house have in it: so many things, each one of these. */
export interface Household {
  readonly count: CountRange;
  readonly goods: readonly HouseholdGood[];
}

/** A piece of scenery: what it looks like, and what it means to the rules. */
export interface PropDefinition extends PropLook {
  readonly name: string;
  readonly cover: Cover;
  /** Whether nobody can walk where it stands. What is low or gives way, such as bones, reeds or snow, blocks nobody. */
  readonly blocksMovement: boolean;
  /** What it stands on, where that is less than its size: there is room to walk under the rest. */
  readonly footing?: PropFooting;
  /** The pieces of ground it stands on, where there is a way through between them, as between the two sides of a gate: each hides and blocks as a thing of its own does. */
  readonly feet?: readonly PropFooting[];
  /** What it is made of where it is a house fighters go into: they walk on its floors, and only its walls and stairs stand in their way. */
  readonly house?: PropHouse;
  /** What there is to be carried out of it, where it is such a house; none: nothing. */
  readonly household?: Household;
  /** The prop that a line of these across the board begins with, such as what a river runs out of. None when it begins as it goes on. */
  readonly lineStart?: string | null;
  /** Whether it is made to be looked at from its front, like a face or an oven's mouth: placed freely, it faces the board's near side (-Z). */
  readonly hasFront?: boolean;
  /** Whether pixel art, too, draws its grim twin where the land is cursed, as its own model is too bright for that. Without it pixel art keeps the model made for pixel art. */
  readonly grimInPixels?: boolean;
}

export interface CountRange {
  readonly min: number;
  readonly max: number;
}

/** One kind of prop a terrain holds: how many, and how they are placed (a placement's name). */
export interface PropRule {
  readonly prop: string;
  readonly count: CountRange;
  readonly place: string;
}

/** A prop that stands on a battlefield every time, always at the same spot. */
export interface Landmark {
  readonly prop: string;
  /** The middle of its footprint. */
  readonly at: Point;
  /** Which way it is turned, in degrees clockwise seen from above: 0 looks to the far side. */
  readonly turn: number;
}

/** A road over a battlefield: it bends through these spots, each further from the near side than the last. */
export interface TerrainRoad {
  readonly width: number;
  readonly through: readonly Point[];
}

/** A part of a battlefield with props of its own, thrown for there alone, such as the cover beside one of the ways over it. */
export interface TerrainPatch {
  readonly name: string;
  readonly area: Area;
  readonly props: readonly PropRule[];
}

/** Where one guard stands as the battle opens, and which way they look, in degrees clockwise seen from above: 0 is to the far side. */
export interface GuardPost {
  readonly at: Point;
  readonly turn: number;
  /** The kind of foe it is kept for, by id; whoever comes next where it doesn't say. */
  readonly foe?: string;
}

/** The posts of guards who keep watch together, and the spots they walk round from there; none: they stay. */
export interface GuardGroupPosts {
  readonly posts: readonly GuardPost[];
  readonly round?: readonly Point[];
  /** Whether they stay by what they keep whatever they hear; not unless it says so. */
  readonly stays?: boolean;
}

/** What of a battlefield is the same every time, however the rest of it falls out. Spots are in metres from its corner at the left of the near side. */
export interface FixedGround {
  /** How far from the near side the ways over it lead: to where something closes it, such as a gate. */
  readonly waysLead: number;
  readonly landmarks: readonly Landmark[];
  readonly road?: TerrainRoad;
  readonly patches: readonly TerrainPatch[];
  /** How its guards may be set out: one of these is thrown for each time. Where a mission has fewer guards than posts, the last posts stay empty. */
  readonly watches: readonly (readonly GuardGroupPosts[])[];
}

/** How much ground a battlefield takes, in metres: `width` from west to east, `depth` from south to north. */
export interface FieldRoom {
  readonly width: number;
  readonly depth: number;
}

/** A kind of battlefield, such as a street with houses or a cave. */
export interface TerrainType {
  readonly id: string;
  readonly name: string;
  /** The board's overall shape: a layout's name, such as a street down the middle. */
  readonly layout: string;
  /** Its own size, in metres, which its props are counted for: made larger, it gets more of them. */
  readonly size: FieldRoom;
  readonly soil: Soil;
  readonly ground: string;
  readonly mood: Mood;
  /** The kind of place it is heard as, by its id among the theme's; the theme's usual one where it doesn't say. */
  readonly sound?: string;
  /** Where it is first looked at from; none: whole, from its side. */
  readonly firstSight?: FirstSight;
  /** What stands on it at the same spots every time, and what goes with that; none: all of it is thrown for. */
  readonly fixed?: FixedGround;
  readonly props: readonly PropRule[];
}

/** The props a kind of battlefield is made of, by id: those it always has and those it may have. */
export function propsNamedBy({ fixed, props }: Pick<TerrainType, "fixed" | "props">): readonly string[] {
  return [...(fixed?.landmarks ?? []), ...(fixed?.patches ?? []).flatMap((patch) => patch.props), ...props].map(({ prop }) => prop);
}

/** Whether a kind of battlefield can be cut into hexes: not where something stands just where it was put, nor where a house has a shape of its own. */
export function fitsHexes(terrain: Pick<TerrainType, "fixed" | "props">, props: readonly PropDefinition[]): boolean {
  const named = new Set(propsNamedBy(terrain));
  return !terrain.fixed && !props.some(({ id, house }) => house?.outline && named.has(id));
}

/** A size a mission may ask a battlefield to be made in, in cells: `across` from west to east, `along` from the first side's edge to the second's. */
export interface FieldSize {
  readonly id: string;
  readonly name: string;
  readonly across: number;
  readonly along: number;
}

export interface BattlefieldContent {
  readonly terrains: readonly TerrainType[];
  /** The sizes battlefields come in besides each terrain's own, which is the small one. */
  readonly sizes?: readonly FieldSize[];
  readonly props: readonly PropDefinition[];
}
