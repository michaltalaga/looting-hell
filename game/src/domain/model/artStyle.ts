/**
 * A way of drawing the game, taken from a picture painted in it: the textures its surfaces wear, how light falls,
 * how colours are graded, and the colours each fighter type wears. Only for show, never read by the rules. Content,
 * one file a style, edited in the content editor.
 */
export interface ArtStyle {
  readonly id: string;
  readonly name: string;
  /** The address of the picture the style is taken from, which the game is checked against; null for none. */
  readonly picture: string | null;
  /** The address of each texture, by the surface that wears it (skin, linen, plaster, cobble…); a surface not named keeps its own. */
  readonly textures: Readonly<Record<string, string>>;
  readonly shading: StyleShading;
  /** The style's light and colour; null keeps the board's own. */
  readonly light: StyleLight | null;
  /** The colours fighters wear in the style's picture, by warband and fighter type; a fighter type not named keeps its own. */
  readonly outfits: readonly StyleOutfit[];
}

/** How light and edges are drawn. */
export interface StyleShading {
  /** Light falls in this many flat steps, as in a cartoon; 0 keeps it smooth. */
  readonly lightSteps: number;
  /** The dark line drawn round fighters and scenery: its width in metres, 0 for none. */
  readonly outline: number;
}

/** A light's colour, and the least strength it has whatever the board's mood. */
export interface StyleLamp {
  readonly colour: string;
  readonly least: number;
}

/** How a style lights the board and grades the picture, over the board's own mood. */
export interface StyleLight {
  /** Film-like tone mapping, which softens bright colours; off keeps them as painted. */
  readonly filmic: boolean;
  readonly exposure: number;
  readonly contrast: number;
  /** More (up to 100) or less (down to -100) colour than the light gives. */
  readonly saturation: number;
  /** The light from all round, and the colour it has from below. */
  readonly sky: StyleLamp;
  readonly ground: string;
  /** The light from one direction, which casts the shadows. */
  readonly sun: StyleLamp;
  /** How much of the board's fog is kept: 1 all, 0 none. */
  readonly fog: number;
}

/** What one fighter type wears in a style: its skin and the colour of each layer of clothing it wears. */
export interface StyleOutfit {
  readonly warband: string;
  readonly fighterType: string;
  readonly skin: string | null;
  readonly clothes: Readonly<Record<string, string>>;
}

/** The game as its own models and textures draw it, with nothing changed. */
export const AS_MADE: ArtStyle = { id: "as-made", name: "As made", picture: null, textures: {}, shading: { lightSteps: 0, outline: 0 }, light: null, outfits: [] };
