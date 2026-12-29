import blackMarsh from "./black-marsh.webp";
import cityOfDis from "./city-of-dis.webp";
import { FOLDS, HIGH, SEAL, WIDE } from "./folds";
import outskirts from "./outskirts.webp";
import type { Spot } from "./rims";
import { RIMS } from "./rims";
import riverOfBlood from "./river-of-blood.webp";
import arrow from "./seals/arrow.webp";
import bell from "./seals/bell.webp";
import candle from "./seals/candle.webp";
import feather from "./seals/feather.webp";
import foot from "./seals/foot.webp";
import gridiron from "./seals/gridiron.webp";
import hand from "./seals/hand.webp";
import sootyUrl from "./seals/sooty.webp";
import tongs from "./seals/tongs.webp";
import { SIGNS } from "./signs";
import tenDitches from "./ten-ditches.webp";
import theBoulders from "./the-boulders.webp";
import theIce from "./the-ice.webp";
import theMire from "./the-mire.webp";
import theStorm from "./the-storm.webp";

/**
 * Hell as Dante walked it: our camp on the ground, and under it a pit with nine levels, one below another, on one long sheet that
 * is folded up from its foot. Its spots are those of the picture, read off it by eye: a new picture needs them anew.
 */

const spot = (x: number, y: number): Spot => ({ x, y });

/** The commonest colours of the picture, and those that little of it has but that are missed: blood, fire, gold, turf, slate and smoke. */
const COLOURS = [
  "#0b0806",
  "#120a07",
  "#0a0d10",
  "#151210",
  "#201c18",
  "#1d2124",
  "#332014",
  "#2a2721",
  "#2c3033",
  "#43311f",
  "#36332d",
  "#543c24",
  "#494238",
  "#65482b",
  "#4a4d51",
  "#5d5243",
  "#765533",
  "#6e6354",
  "#88653c",
  "#9a774b",
  "#887c6d",
  "#7b7e83",
  "#b08d5d",
  "#a89e8f",
  "#c4a371",
  "#d1b588",
  "#d8c19d",
  "#e1cdae",
  "#f1e6d2",
  "#57170f",
  "#722519",
  "#952b1c",
  "#ba472a",
  "#ef7a2a",
  "#fbd36a",
  "#d9a53c",
  "#4f5030",
  "#6b683c",
  "#47566a",
];

type Edge = readonly Spot[];
const highest = (edge: Edge) => Math.min(...edge.map(({ y }) => y));
const rightmost = (edge: Edge) => Math.max(...edge.map(({ x }) => x));

/** A level's name stands beside the pit at the right, over the end of its front edge, with room for so much. */
const NAMED = { beside: 28, over: 34, margin: 14, wide: 230 } as const;
const beside = (edge: Edge) => {
  const x = rightmost(edge) + NAMED.beside;
  return { x, y: highest(edge) - NAMED.over, wide: Math.min(NAMED.wide, WIDE - NAMED.margin - x) };
};
/** The first level leaves too little room there, so its name stands under the end of its edge. */
const UNDER_THE_FIRST = { x: 1386, y: 524, wide: 136 } as const;

/** So many corners an oval has. */
const CORNERS = 24;
/** So much of a district stands over the middle of its mark, which lies at its foot. */
const STANDS = 0.3;

function oval(middle: Spot, wide: number, high: number): readonly Spot[] {
  return Array.from({ length: CORNERS }, (_, index) => {
    const turn = (index / CORNERS) * 2 * Math.PI;
    return spot(Math.round(middle.x + (Math.cos(turn) * wide) / 2), Math.round(middle.y + (Math.sin(turn) * high) / 2));
  });
}

const district = (mark: Spot, wide: number, high: number) => ({ mark, outline: oval(spot(mark.x, mark.y - high * STANDS), wide, high) });

/** The two ends of the lake of ice, which has no edge to look over. */
const LAKE = [spot(553, 3094), spot(983, 3094)];

/** A level, its front edge, and the seal that lies under it until the next is opened. */
const level = (id: string, url: string, edge: Edge, seal: { readonly url: string; readonly sign: readonly string[] } | null, name = beside(edge)) => ({ id, url, edge, seal, name });

/** All of them, from the gate down. */
const LEVELS = [
  level("outskirts", outskirts, RIMS.outskirts, { url: foot, sign: SIGNS.foot }, UNDER_THE_FIRST),
  level("the-storm", theStorm, RIMS["the-storm"], { url: arrow, sign: SIGNS.arrow }),
  level("the-mire", theMire, RIMS["the-mire"], { url: bell, sign: SIGNS.bell }),
  level("the-boulders", theBoulders, RIMS["the-boulders"], { url: candle, sign: SIGNS.candle }),
  level("black-marsh", blackMarsh, RIMS["black-marsh"], { url: tongs, sign: SIGNS.tongs }),
  level("city-of-dis", cityOfDis, RIMS["city-of-dis"], { url: hand, sign: SIGNS.hand }),
  level("river-of-blood", riverOfBlood, RIMS["river-of-blood"], { url: feather, sign: SIGNS.feather }),
  level("ten-ditches", tenDitches, RIMS["ten-ditches"], { url: gridiron, sign: SIGNS.gridiron }),
  level("the-ice", theIce, LAKE, null),
];

/** The picture, and where each level and district of `content/hell.json` is on it. */
export const NINE_LEVELS = {
  wide: WIDE,
  high: HIGH,
  wax: { ...SEAL, sootyUrl },
  colours: COLOURS,
  levels: Object.fromEntries(LEVELS.map(({ id, url, name, seal }, depth) => {
    const [above, fold] = [LEVELS[depth - 1], FOLDS[depth]];
    // A level is drawn from the edge of the one above, at its highest, and the map lies open to the fold under its own.
    return [id, { url, name, begins: above ? highest(above.edge) : 0, foot: fold?.foot ?? HIGH, ...(fold && seal && { fold: { top: fold.top, seal } }) }];
  })),
  districts: {
    "ferry-landing": district(spot(308, 440), 295, 145),
    pawnshops: district(spot(637, 491), 210, 155),
    "indulgence-market": district(spot(800, 496), 170, 126),
    kitchens: district(spot(997, 506), 210, 185),
    "mammons-diggings": district(spot(1227, 486), 200, 100),
    "judges-seat": district(spot(345, 858), 230, 300),
    "waiting-ground": district(spot(610, 915), 250, 130),
    "record-tower": district(spot(900, 838), 100, 120),
    windmills: district(spot(1205, 905), 330, 320),
    "tax-house": district(spot(545, 2395), 180, 150),
    "archive-of-sins": district(spot(905, 2395), 180, 150),
    ironworks: district(spot(1080, 2395), 180, 150),
    "burning-tombs": district(spot(720, 2452), 330, 80),
  },
};
