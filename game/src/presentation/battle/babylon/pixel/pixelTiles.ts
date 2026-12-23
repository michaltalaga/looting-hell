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

/** Rock cooled into upright columns, each its own shade, a dark joint between them and a step here and there. */
function columns(shades: readonly string[], joint: string, seed: number): PixelTile {
  const tile = new PixelTile(joint, seed);
  for (let x = 0; x < TILE_SIZE; x += 8) {
    const step = tile.upTo(TILE_SIZE);
    tile.rect(x, 0, 7, TILE_SIZE, shades[tile.upTo(shades.length)] as string).rect(x, step, 7, 1, joint);
  }
  return tile;
}

/** A dark crust split into plates, molten rock shining in the cracks between them. */
function cracked(crust: string, shades: readonly string[], seed: number): PixelTile {
  const tile = new PixelTile(crust, seed).speckle(shades, 240, 5);
  const middles = Array.from({ length: PLATES }, () => ({ x: tile.next() * TILE_SIZE, y: tile.next() * TILE_SIZE }));
  for (let y = 0; y < TILE_SIZE; y += 1) {
    for (let x = 0; x < TILE_SIZE; x += 1) {
      const [near = 0, next = 0] = middles.map((middle) => Math.hypot(roundTile(x - middle.x), roundTile(y - middle.y))).sort((a, b) => a - b);
      if (next - near < CRACK.core) tile.shine(x, y, 1, 1, "#ffb03a");
      else if (next - near < CRACK.edge) tile.shine(x, y, 1, 1, "#d9481a");
    }
  }
  return tile;
}
/** How many plates a cracked tile has, and how wide its cracks are, in texels: the hot middle, and with their edges. */
const PLATES = 7;
const CRACK = { core: 1.1, edge: 2.6 };
/** The shorter way from one texel to another across a tile that repeats. */
const roundTile = (by: number) => Math.abs(by) > TILE_SIZE / 2 ? TILE_SIZE - Math.abs(by) : Math.abs(by);

/** Molten rock: it shines all over, hotter and cooler in streaks, a few flakes of crust afloat on it. */
function molten(base: string, seed: number): PixelTile {
  const tile = new PixelTile(base, seed).shine(0, 0, TILE_SIZE, TILE_SIZE, base);
  for (let index = 0; index < 90; index += 1) tile.shine(tile.upTo(TILE_SIZE), tile.upTo(TILE_SIZE), 4 + tile.upTo(9), 1 + tile.upTo(2), ["#d9581c", "#ffb03a", "#e5701e"][tile.upTo(3)] as string);
  for (let index = 0; index < 14; index += 1) tile.rect(tile.upTo(TILE_SIZE), tile.upTo(TILE_SIZE), 2 + tile.upTo(5), 1 + tile.upTo(2), "#5a2c22");
  return tile;
}

/** A thin slanting line, a texel at a time. */
function slash(tile: PixelTile, x: number, y: number, length: number, colour: string): void {
  for (let step = 0; step < length; step += 1) tile.rect(x + step, y + (step >> 1), 1, 1, colour);
}

/** The kinds of ground a cell can be covered with, in the order they lie in the ground's sheet. */
export const COVERS = ["grass", "earth", "rock", "cobble", "ash", "cinders", "crust", "lava_cracks", "ice", "snow", "flesh", "gristle", "flagstone", "mud", "gore", "bog", "stagnant", "sand", "scorched"] as const;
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
  ash: () => new PixelTile("#6a6063", 211).speckle(["#625a5d", "#736a6b"], 340, 5).speckle(["#847a78"], 26),
  cinders: () => {
    const tile = new PixelTile("#4f464a", 223).speckle(["#463d42", "#5a5053"], 300, 3);
    for (let index = 0; index < 7; index += 1) tile.shine(tile.upTo(TILE_SIZE), tile.upTo(TILE_SIZE), 1 + tile.upTo(2), 1, "#e0561c");
    return tile;
  },
  crust: () => new PixelTile("#4a3b3c", 227).speckle(["#423436", "#554445"], 280, 5).speckle(["#665150"], 24),
  lava_cracks: () => cracked("#453637", ["#3d2f31", "#524041"], 229),
  ice: () => {
    const tile = new PixelTile("#7f9fb4", 233).speckle(["#7696ac", "#8aaabd"], 160, 9);
    for (let index = 0; index < 9; index += 1) slash(tile, tile.upTo(TILE_SIZE), tile.upTo(TILE_SIZE), 4 + tile.upTo(8), "#b9d3dd");
    return tile;
  },
  snow: () => new PixelTile("#b4c3cf", 239).speckle(["#a7b8c6", "#c1cfd8"], 220, 6).speckle(["#d9e3e8"], 24),
  flesh: () => {
    const tile = new PixelTile("#6f3a3c", 241).speckle(["#653437", "#794345"], 260, 5);
    for (let index = 0; index < 10; index += 1) tile.rect(tile.upTo(TILE_SIZE), tile.upTo(TILE_SIZE), 5 + tile.upTo(8), 1, "#52272c");
    return tile.speckle(["#97605c"], 18);
  },
  gristle: () => new PixelTile("#825c52", 251).speckle(["#79534a", "#8c665b"], 240, 6).speckle(["#5f3536"], 40, 4),
  flagstone: () => blocks(["#5c5055", "#645760", "#554a50"], "#3a3136", "#716369", 32, 16, 257),
  mud: () => {
    const tile = new PixelTile("#55443a", 263).speckle(["#4c3d34", "#5e4c41"], 280, 5);
    for (let index = 0; index < 9; index += 1) tile.rect(tile.upTo(TILE_SIZE), tile.upTo(TILE_SIZE), 3 + tile.upTo(5), 1, "#3d302a");
    return tile.speckle(["#77655a"], 20);
  },
  gore: () => new PixelTile("#4e2c2b", 271).speckle(["#452525", "#593331"], 260, 6).speckle(["#7a1b22"], 46, 7).speckle(["#a8444a"], 8, 3),
  bog: () => {
    const tile = new PixelTile("#474a33", 277).speckle(["#3e412d", "#50543a"], 300, 6);
    for (let index = 0; index < 12; index += 1) tile.rect(tile.upTo(TILE_SIZE), tile.upTo(TILE_SIZE), 1, 2 + tile.upTo(3), "#6b7145");
    return tile;
  },
  stagnant: () => new PixelTile("#2c3a3a", 281).speckle(["#263232", "#334343"], 180, 9).speckle(["#5c6f45"], 34, 3).speckle(["#6f8f8a"], 10, 5),
  sand: () => new PixelTile("#a06c45", 283).speckle(["#96643f", "#aa754d"], 260, 7).speckle(["#c08d61"], 30, 3),
  scorched: () => new PixelTile("#6f4a38", 293).speckle(["#644232", "#7a5340"], 260, 6).speckle(["#e0761c"], 6),
};

/** The slab's sides under ground of each cover: layers of earth or rock. */
export const CLIFF_TILES: Readonly<Record<"earth" | "rock" | "basalt" | "ice" | "flesh", Painter>> = {
  earth: () => {
    const tile = new PixelTile("#5a3a21", 3).speckle(["#4a2f1a", "#694427"], 420, 3);
    for (let y = 6; y < TILE_SIZE; y += 11) tile.rect(0, y, TILE_SIZE, 1, "#3c2414");
    return tile;
  },
  rock: () => blocks(["#4d4542", "#554c48", "#47403d"], "#332c2b", "#5f5651", 32, 16, 31),
  basalt: () => columns(["#3a3036", "#42373d", "#332a30"], "#211a20", 263),
  ice: () => columns(["#5f8199", "#6d90a6", "#55768e"], "#3f5d75", 269),
  flesh: () => {
    const tile = new PixelTile("#6d3034", 271).speckle(["#5f282d", "#7b3a3c"], 300, 4);
    for (let y = 5; y < TILE_SIZE; y += 13) tile.rect(0, y, TILE_SIZE, 2, "#8a4a48").rect(0, y + 2, TILE_SIZE, 1, "#4a1c23");
    return tile;
  },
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
  bone: () => new PixelTile("#cbb894", 109).speckle(["#bfab86", "#d6c5a4"], 90, 5).speckle(["#9c8763"], 16, 4),
  old_bone: () => new PixelTile("#a08c6c", 113).speckle(["#937f60", "#ad9a7a"], 90, 5).speckle(["#75624a"], 20, 4),
  basalt: () => new PixelTile("#4b4048", 127).speckle(["#433840", "#554952"], 90, 5),
  obsidian: () => {
    const tile = new PixelTile("#3f3249", 131).speckle(["#362a40", "#4a3b56"], 60, 6);
    for (let index = 0; index < 7; index += 1) slash(tile, tile.upTo(TILE_SIZE), tile.upTo(TILE_SIZE), 5 + tile.upTo(8), "#7d6a94");
    return tile;
  },
  dis_brick: () => blocks(["#6b3a38", "#743f3b", "#613433"], "#3a1e22", "#86504a", 16, 8, 137),
  dis_roof: () => shingles("#3d3446", ["#463c50", "#352d3d"], "#241d2c", 8, 7, 139),
  marble: () => {
    const tile = new PixelTile("#a39c9c", 149).speckle(["#989191", "#aea8a6"], 60, 6);
    for (let index = 0; index < 6; index += 1) slash(tile, tile.upTo(TILE_SIZE), tile.upTo(TILE_SIZE), 6 + tile.upTo(9), "#857d80");
    return tile;
  },
  rust: () => new PixelTile("#7a4630", 151).speckle(["#6c3c2a", "#8a5236"], 170, 4).speckle(["#a56a3e"], 26, 2),
  bronze: () => new PixelTile("#94703a", 157).speckle(["#886534", "#a07c44"], 40, 4),
  gold: () => {
    const tile = new PixelTile("#b57f24", 163);
    for (let index = 0; index < 190; index += 1) {
      const [x, y] = [tile.upTo(TILE_SIZE), tile.upTo(TILE_SIZE)];
      tile.rect(x, y, 3, 2, tile.next() > 0.4 ? "#dba638" : "#c8922c").rect(x, y + 1, 2, 1, "#f6d873");
    }
    return tile;
  },
  blood: () => new PixelTile("#7a1b22", 167).speckle(["#6c151d", "#8a2429"], 70, 9).speckle(["#c2474a"], 14, 5),
  bog: () => new PixelTile("#4b4a33", 179).speckle(["#42412c", "#55543b"], 90, 4),
  sand: () => new PixelTile("#b07a4f", 181).speckle(["#a67148", "#bb8558"], 60, 6),
  sandstone: () => blocks(["#a37a55", "#ab8260", "#9a714d"], "#6f4d35", "#b98f6a", 16, 10, 191),
  black_water: () => new PixelTile("#1b2a33", 173).speckle(["#16232b", "#22343f"], 60, 9).speckle(["#4f7f86"], 12, 6),
  flesh: () => new PixelTile("#a85a54", 173).speckle(["#9b4f4b", "#b56962"], 130, 6).speckle(["#7d3839"], 26, 7),
  pale_flesh: () => new PixelTile("#b98a72", 179).speckle(["#ad7f69", "#c4967c"], 90, 4),
  ice: () => {
    const tile = new PixelTile("#8fb6c9", 181).speckle(["#82aac0", "#9dc3d3"], 90, 7);
    for (let index = 0; index < 8; index += 1) slash(tile, tile.upTo(TILE_SIZE), tile.upTo(TILE_SIZE), 5 + tile.upTo(9), "#d3e9ee");
    return tile;
  },
  snow: () => new PixelTile("#cdd8df", 191).speckle(["#bfcdd6", "#dae3e8"], 90, 5),
  pitch: () => new PixelTile("#2c2529", 193).speckle(["#241e22", "#372f33"], 50, 8).speckle(["#6a5c60"], 12, 4),
  sulphur: () => new PixelTile("#b5a03c", 197).speckle(["#a6912f", "#c4b04c"], 120, 4).speckle(["#dccd74"], 24, 3),
  red_cloth: () => new PixelTile("#8c2b28", 199).speckle(["#7e2424", "#99342e"], 80, 2),
  wax: () => new PixelTile("#d3c39b", 283).speckle(["#c6b58c", "#ded0ac"], 40, 5),
  rope: () => boards("#a08450", ["#8f7444", "#b0945e"], "#6d562f", 4, 293),
  lava: () => molten("#f08a24", 307),
};
/** What a surface with no tile of its own is drawn with. */
export const PLAIN_SURFACE = "dark_wood";
/** A stand-in's surfaces that go by another name here. */
export const SURFACE_ALIASES: Readonly<Record<string, string>> = { metal: "iron" };
