import { PixelTile, TILE_SIZE } from "./pixelTile";

/** Paints a tile. */
type Painter = () => PixelTile;

/** Boards side by side, this wide, each with its own shade, a dark seam and a few streaks of grain. */
function boards(base: string, shades: readonly string[], seam: string, width: number, seed: number): PixelTile {
  const tile = new PixelTile(base, seed);
  for (let y = 0; y < TILE_SIZE; y += width) {
    tile.rect(0, y, TILE_SIZE, width, [base, ...shades][tile.upTo(shades.length + 1)] as string);
    for (let streak = 0; streak < 5; streak += 1) tile.rect(tile.upTo(TILE_SIZE), y + 1 + tile.upTo(width - 1), 4 + tile.upTo(9), 1, shades[tile.upTo(shades.length)] as string);
    tile.rect(0, y, TILE_SIZE, 1, seam);
    tile.rect(tile.upTo(TILE_SIZE), y, 1, width, seam);
  }
  return tile;
}

/** Courses of blocks, every other one shifted, each block its own shade, with a lit top edge and a dark joint. */
function blocks(shades: readonly string[], joint: string, lit: string, width: number, height: number, seed: number): PixelTile {
  const tile = new PixelTile(joint, seed);
  for (let y = 0; y < TILE_SIZE; y += height) {
    const shift = (y / height) % 2 === 0 ? 0 : width / 2;
    for (let x = 0; x < TILE_SIZE; x += width) {
      const shade = shades[tile.upTo(shades.length)] as string;
      tile.rect(x + shift + 1, y, width - 1, height - 1, shade);
      tile.rect(x + shift + 1, y + height - 2, width - 1, 1, lit);
      if (tile.next() > 0.6) tile.rect(x + shift + 2 + tile.upTo(width - 4), y + 1 + tile.upTo(height - 3), 2, 1, joint);
    }
  }
  return tile;
}

/** Overlapping rows of tiles: rounded lower ends, a dark line under each row, the odd tile paler or darker. */
function shingles(base: string, shades: readonly string[], under: string, width: number, height: number, seed: number): PixelTile {
  const tile = new PixelTile(base, seed);
  for (let y = 0; y < TILE_SIZE; y += height) {
    const shift = (y / height) % 2 === 0 ? 0 : width / 2;
    for (let x = 0; x < TILE_SIZE; x += width) {
      tile.rect(x + shift, y, width, height, tile.next() > 0.55 ? (shades[tile.upTo(shades.length)] as string) : base);
      tile.rect(x + shift, y, width, 1, under);
      tile.rect(x + shift, y, 1, height, under);
    }
  }
  return tile;
}

/** Clumps of leaves: blobs of light over dark, lit on their upper side. */
function clumps(dark: string, middle: string, light: string, count: number, size: number, seed: number): PixelTile {
  const tile = new PixelTile(dark, seed);
  for (let index = 0; index < count; index += 1) {
    const [x, y] = [tile.upTo(TILE_SIZE), tile.upTo(TILE_SIZE)];
    tile.rect(x, y, size, size - 1, middle).rect(x + 1, y - 1, size - 2, size + 1, middle);
    tile.rect(x + 1, y + size - 2, size - 2, 1, light);
  }
  return tile;
}

/** Straws hanging down in uneven bundles. */
function straw(base: string, shades: readonly string[], seed: number): PixelTile {
  const tile = new PixelTile(base, seed);
  for (let index = 0; index < 260; index += 1) tile.rect(tile.upTo(TILE_SIZE), tile.upTo(TILE_SIZE), 1, 3 + tile.upTo(6), shades[tile.upTo(shades.length)] as string);
  for (let y = 0; y < TILE_SIZE; y += 16) for (let x = 0; x < TILE_SIZE; x += 1) tile.rect(x, y + (tile.upTo(3) - 1), 1, 1, shades[0] as string);
  return tile;
}

/** The kinds of ground a cell can be covered with, in the order they lie in the ground's sheet. */
export const COVERS = ["grass", "earth", "rock", "cobble"] as const;
export type Cover = (typeof COVERS)[number];

export const COVER_TILES: Readonly<Record<Cover, Painter>> = {
  grass: () => new PixelTile("#6d6a34", 5).speckle(["#7c7a3e", "#5c5a2c", "#666330"], 700).speckle(["#8f8a48"], 60),
  earth: () => {
    const tile = new PixelTile("#84683f", 11).speckle(["#7a5f3a", "#8d7148"], 260);
    for (let index = 0; index < 12; index += 1) {
      const [x, y] = [tile.upTo(TILE_SIZE), tile.upTo(TILE_SIZE)];
      tile.rect(x, y, 2, 1, "#64492a").rect(x, y + 1, 2, 1, "#b0935c");
    }
    return tile;
  },
  rock: () => {
    const tile = new PixelTile("#5f5752", 23).speckle(["#58504c", "#68605a"], 300, 4);
    for (let index = 0; index < 14; index += 1) tile.rect(tile.upTo(TILE_SIZE), tile.upTo(TILE_SIZE), 2 + tile.upTo(5), 1, "#453d3b");
    return tile;
  },
  cobble: () => blocks(["#746a62", "#7d736a", "#6b615a"], "#4e4540", "#8b8077", 16, 8, 9),
};

/** The slab's sides under ground of each cover: layers of earth or rock. */
export const CLIFF_TILES: Readonly<Record<"earth" | "rock", Painter>> = {
  earth: () => {
    const tile = new PixelTile("#5a3a21", 3).speckle(["#4a2f1a", "#694427"], 420, 3);
    for (let y = 6; y < TILE_SIZE; y += 11) tile.rect(0, y, TILE_SIZE, 1, "#3c2414");
    return tile;
  },
  rock: () => blocks(["#4d4542", "#554c48", "#47403d"], "#332c2b", "#5f5651", 32, 16, 31),
};

/** What scenery is drawn with, by the name of a model's own material or a stand-in's surface. */
export const SURFACE_TILES: Readonly<Record<string, Painter>> = {
  plaster: () => new PixelTile("#c3aa80", 41).speckle(["#b89f76", "#cdb58c"], 90, 4),
  timber: () => boards("#4c3220", ["#553a26", "#432b1b"], "#33200f", 16, 43),
  wood: () => boards("#8a6238", ["#946b40", "#7e5831"], "#573a1e", 8, 47),
  dark_wood: () => boards("#5f4127", ["#694a2e", "#543922"], "#38240f", 8, 53),
  roof: () => shingles("#9a4128", ["#a84c30", "#8a3822"], "#642416", 8, 6, 59),
  thatch: () => straw("#a8863f", ["#8a6b2e", "#bd9b50", "#977637"], 61),
  stone: () => blocks(["#8a8078", "#938981", "#80766f"], "#5d544e", "#a0968c", 16, 10, 67),
  boulder: () => new PixelTile("#857d78", 71).speckle(["#7c746f", "#8f8782"], 60, 4),
  cave_stone: () => new PixelTile("#5d5350", 73).speckle(["#554b48", "#665b57"], 60, 4),
  charred: () => new PixelTile("#46372f", 79).speckle(["#3a2d26", "#524138"], 120, 4),
  bark: () => new PixelTile("#5c4230", 83).speckle(["#4c3626", "#6a4d38"], 140, 4),
  leaves: () => clumps("#4a5a24", "#5d6f2c", "#7a8a3a", 150, 5, 89),
  needles: () => clumps("#2c4530", "#38563a", "#4d6d48", 170, 4, 97),
  iron: () => new PixelTile("#6b6a70", 101),
  window: () => new PixelTile("#2a2230", 103).rect(0, 0, TILE_SIZE, 1, "#4c3220"),
  sacking: () => new PixelTile("#a58a5c", 107).speckle(["#977c50"], 60, 2),
};
/** What a surface with no tile of its own is drawn with. */
export const PLAIN_SURFACE = "dark_wood";
/** A stand-in's surfaces that go by another name here. */
export const SURFACE_ALIASES: Readonly<Record<string, string>> = { metal: "iron" };
