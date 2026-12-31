/** How the things of a battlefield look, as its content says it: whoever draws them needs to know no more. */

export type PropKind = "building" | "furniture" | "light" | "tree" | "rock" | "wall" | "other";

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

/** Where something may rest on a prop, such as on a bed: over which spot of its footprint, and how high that is, in metres. */
export type PropRest = Omit<PropFire, "width">;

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

/** A storey of a house, other than the one on the ground, as it is drawn. */
export interface StoreyLook {
  /** 1 is the upper floor, -1 the cellar. */
  readonly level: number;
  /** The prop drawn for it. An upper floor's stands on the ground as the house does, and holds what of the walls is under it as well, down to where the house's own prop ends; a cellar's stands on the cellar's floor. */
  readonly prop: string;
}

/** What is drawn of a house that fighters go into besides the prop itself, which is its walls on the ground. */
export interface HouseLook {
  /** The prop drawn over all of its storeys, the roof with the upper part of the walls, which comes off while there is somebody inside to be seen. */
  readonly top: string;
  /** The prop hung in each of its doorways, a door's leaf: its hinges are on the right as seen from outside. */
  readonly door: string;
  /** Its other storeys, where it has more than the one on the ground. */
  readonly storeys?: readonly StoreyLook[];
}

/** What a piece of scenery looks like. Its model's origin is the bottom centre of its footprint, +Z its front. */
export interface PropLook {
  readonly id: string;
  readonly kind: PropKind;
  /** The footprint (width across, depth front to back) and height, in metres. */
  readonly size: PropSize;
  /** The colour of the light it casts, or null when it casts none. */
  readonly glow: string | null;
  /** The fires that burn on it, in the colour of its glow. One that glows without any, such as a pool of lava, only shines. */
  readonly fires?: readonly PropFire[];
  /** The liquids in it: water in a river, blood in the two basins of a fountain. The view draws them moving, over whatever its model has there. */
  readonly liquids?: readonly PropLiquid[];
  /** Where what rests on it does, turned as it is itself; nothing: in its middle, on the ground. */
  readonly rest?: PropRest;
  /** What else is drawn of it, where it is a house that fighters go into. */
  readonly house?: HouseLook;
  /** Which stand-in shape to draw until the prop has a model. */
  readonly shape: string;
}

/** A place's own colours, laid over its whole picture so that it is told from every other: what dark things lean to, and what light ones do. */
export interface PlaceColours {
  readonly shadows: string;
  readonly lights: string;
  /** How far apart dark and light are, and how strong the colours of things stay, each in percent of how they are painted. */
  readonly contrast: number;
  readonly vividness: number;
}

/** Mist that drifts in banks low over the ground. */
export interface GroundMist {
  readonly colour: string;
  /** How much of the ground it hides, in percent: at 60 about half of it, in banks with clear ground between them, at 30 a wisp here and there. */
  readonly thickness: number;
  /** How high it reaches, in metres. */
  readonly height: number;
}

/** How a board looks: the sky, the fog, and how dark it is (0 bright day, 100 black). */
export interface Mood {
  readonly sky: string;
  readonly fog: string;
  readonly darkness: number;
  /** What lies round the board: the smoke and fires of hell, unless it is a place on earth, by night. */
  readonly around?: "hell" | "night";
  /** The colours of the place; left out, things keep those they are painted in. */
  readonly colours?: PlaceColours;
  /** Mist over its ground, where there is any. */
  readonly mist?: GroundMist;
}

/** Where a battlefield is first looked at from, before the battle begins: at which spot of its ground, turned which way (in degrees clockwise seen from above: 0 is to the far side), and how many metres high the picture is there. */
export interface FirstSight {
  readonly at: { readonly x: number; readonly z: number };
  readonly turn: number;
  readonly metresHigh: number;
}

/** What the ground of a battlefield mostly is. */
export type Soil = "grass" | "earth" | "rock" | "ash" | "brimstone" | "ice" | "flesh" | "flagstone" | "mire" | "marsh" | "sand" | "blight";
