/**
 * The content battlefields are made from: props (houses, trees, lamps) and terrain types that say
 * which props a board holds and how they are laid out. Both are data, edited in the content editor.
 */

export type PropKind = "building" | "furniture" | "light" | "tree" | "rock" | "wall" | "other";

/** How much a prop hides a fighter behind it. */
export type Cover = "none" | "light" | "heavy";

export interface PropSize {
  readonly width: number;
  readonly depth: number;
  readonly height: number;
}

/** A fire burning on a prop: where its flames rise from, and how wide it is, in metres. */
export interface PropFire {
  /** To the right of the footprint's middle, as seen from the prop's front. */
  readonly right: number;
  /** Toward the prop's front from the footprint's middle. */
  readonly front: number;
  readonly height: number;
  readonly width: number;
}

/** What a liquid is. */
export type LiquidKind = "water" | "dirty-water" | "blood" | "pitch";

/**
 * How a liquid lies: a stream runs along its prop's width, on into the next piece in line and over the gaps between
 * them, shallow there; a spring is where the stream in line with it begins, inside its prop, and runs out to the right,
 * as seen from the prop's front; a pool lies on the ground with a ragged shore; a bowl (round) or a trough (square) is full to its rim.
 */
export type LiquidForm = "stream" | "spring" | "pool" | "bowl" | "trough";

/** A liquid that lies in a prop, over the middle of its footprint. Its size is in metres; a stream is as wide as its `depth`, and so is the mouth of a spring. */
export interface PropLiquid {
  readonly kind: LiquidKind;
  readonly form: LiquidForm;
  readonly width: number;
  readonly depth: number;
  /** How high above the ground its surface is. */
  readonly height: number;
  /** Whether it seethes with bubbles. */
  readonly boils?: boolean;
}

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
export interface HouseStorey {
  /** 1 is the upper floor, -1 the cellar. */
  readonly level: number;
  /** The prop drawn for it. An upper floor's stands on the ground as the house does, and holds what of the walls is under it as well, down to where the house's own prop ends; a cellar's stands on the cellar's floor. */
  readonly prop: string;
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
export interface PropHouse {
  /** The walls of the storey on the ground. */
  readonly walls: readonly WallPart[];
  /** The corners of its floor, in order round it, where that is no rectangle: such a house stands only where a battle has no hexes, and its model has a floor of its own. */
  readonly outline?: readonly HouseCorner[];
  readonly furniture?: readonly HouseFurniture[];
  /** Its other storeys, where it has more than the one on the ground. */
  readonly storeys?: readonly HouseStorey[];
  readonly stairs?: readonly HouseStairs[];
  /** The prop drawn over all of that, the roof with the upper part of the walls, which comes off while there is somebody inside to be seen. */
  readonly top: string;
  /** The prop hung in each of its doorways, a door's leaf: its hinges are on the right as seen from outside. */
  readonly door: string;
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

/** A piece of scenery. Its model's origin is the bottom centre of its footprint, +Z its front. */
export interface PropDefinition {
  readonly id: string;
  readonly name: string;
  readonly kind: PropKind;
  /** The footprint (width across, depth front to back) and height, in metres. */
  readonly size: PropSize;
  readonly cover: Cover;
  /** Whether nobody can walk where it stands. What is low or gives way, such as bones, reeds or snow, blocks nobody. */
  readonly blocksMovement: boolean;
  /** What it stands on, where that is less than its size: there is room to walk under the rest. */
  readonly footing?: PropFooting;
  /** What it is made of where it is a house fighters go into: they walk on its floors, and only its walls and stairs stand in their way. */
  readonly house?: PropHouse;
  /** What there is to be carried out of it, where it is such a house; none: nothing. */
  readonly household?: Household;
  /** The colour of the light it casts, or null when it casts none. */
  readonly glow: string | null;
  /** The fires that burn on it, in the colour of its glow. One that glows without any, such as a pool of lava, only shines. */
  readonly fires?: readonly PropFire[];
  /** The liquids in it: water in a river, blood in the two basins of a fountain. The view draws them moving, over whatever its model has there. */
  readonly liquids?: readonly PropLiquid[];
  /** The prop that a line of these across the board begins with, such as what a river runs out of. None when it begins as it goes on. */
  readonly lineStart?: string | null;
  /** Whether it is made to be looked at from its front, like a face or an oven's mouth: placed freely, it faces the board's near side (-Z). */
  readonly hasFront?: boolean;
  /** Whether pixel art, too, draws its grim twin where the land is cursed, as its own model is too bright for that. Without it pixel art keeps the model made for pixel art. */
  readonly grimInPixels?: boolean;
  /** Which stand-in shape to draw until the prop has a model. */
  readonly shape: string;
}

/** How a board looks: the sky, the fog, and how dark it is (0 bright day, 100 black). */
export interface Mood {
  readonly sky: string;
  readonly fog: string;
  readonly darkness: number;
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

/** What the ground of a battlefield mostly is. */
export type Soil = "grass" | "earth" | "rock" | "ash" | "brimstone" | "ice" | "flesh" | "flagstone" | "mire" | "marsh" | "sand" | "blight";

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
  readonly props: readonly PropRule[];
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
