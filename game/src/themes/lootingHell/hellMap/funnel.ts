import dis from "./dis.webp";
import funnel from "./funnel.webp";
import outskirts from "./outskirts.webp";
import riverOfBlood from "./river-of-blood.webp";
import type { Spot } from "./rims";
import { RIMS } from "./rims";
import rollUrl from "./roll.webp";
import tenDitches from "./ten-ditches.webp";

/**
 * Hell as Botticelli drew it for Dante (about 1485): a funnel cut open, its levels one below another. Its spots are
 * those of the picture, read off it by eye: a new picture needs them anew.
 */

const spot = (x: number, y: number): Spot => ({ x, y });

const WIDE = 1536;
const HIGH = 1024;
/** So much bare parchment lies between a level's edge and the roll below it: the quill draws clear of that. */
const CLEAR = 100;

const name = (x: number, y: number, wide: number) => ({ x, y, wide });
/** A level is drawn from the edge of the one above, at its highest, and the map unrolled past its own, at its lowest. */
const begins = (above: readonly Spot[]) => Math.min(...above.map(({ y }) => y));
const past = (rim: readonly Spot[]) => Math.max(...rim.map(({ y }) => y)) + CLEAR;
/** The most a district's strip of paper takes across, so that it leaves room for those beside it. */
const STRIP = 258;

/** The commonest colours of the picture, and those that little of it has but that are missed: blood, fire, bricks, water and smoke. */
const COLOURS = [
  "#130a07",
  "#281c13",
  "#3c2a1a",
  "#4e3d2a",
  "#543118",
  "#654325",
  "#6e5437",
  "#7f4c21",
  "#846e53",
  "#91602f",
  "#a18f7b",
  "#a67a44",
  "#b89057",
  "#c7a268",
  "#d0b07b",
  "#d5ba91",
  "#dcc6a2",
  "#e2d0b3",
  "#f4efe8",
  "#520d0a",
  "#752f10",
  "#a03a22",
  "#e06a24",
  "#2f383c",
  "#59605f",
  "#8f8d88",
];

/** So many corners an oval has. */
const CORNERS = 24;

function oval(middle: Spot, wide: number, high: number): readonly Spot[] {
  return Array.from({ length: CORNERS }, (_, index) => {
    const turn = (index / CORNERS) * 2 * Math.PI;
    return spot(Math.round(middle.x + (Math.cos(turn) * wide) / 2), Math.round(middle.y + (Math.sin(turn) * high) / 2));
  });
}

const district = (middle: Spot, wide: number, high: number, named: Spot) => ({ outline: oval(middle, wide, high), name: { ...named, wide: STRIP } });

/** The picture, and where each level and district of `content/hell.json` is on it. */
export const FUNNEL = {
  rollUrl,
  wide: WIDE,
  high: HIGH,
  colours: COLOURS,
  /** The less is left, the thinner the roll. */
  levels: {
    outskirts: { url: outskirts, name: name(300, 42, 500), begins: 0, foot: past(RIMS.outskirts), roll: 150 },
    dis: { url: dis, name: name(1338, 405, 190), begins: begins(RIMS.outskirts), foot: past(RIMS.dis), roll: 138 },
    "river-of-blood": { url: riverOfBlood, name: name(1236, 556, 280), begins: begins(RIMS.dis), foot: past(RIMS["river-of-blood"]), roll: 124 },
    "ten-ditches": { url: tenDitches, name: name(1125, 725, 390), begins: begins(RIMS["river-of-blood"]), foot: past(RIMS["ten-ditches"]), roll: 104 },
    "the-ice": { url: funnel, name: name(985, 905, 500), begins: begins(RIMS["ten-ditches"]), foot: HIGH },
  },
  districts: {
    "ferry-landing": district(spot(235, 200), 350, 170, spot(230, 314)),
    pawnshops: district(spot(625, 170), 250, 184, spot(585, 320)),
    "indulgence-market": district(spot(835, 185), 200, 150, spot(842, 320)),
    kitchens: district(spot(1075, 175), 250, 220, spot(1096, 320)),
    "mammons-diggings": district(spot(1325, 215), 240, 120, spot(1345, 316)),
    "tax-house": district(spot(420, 390), 180, 110, spot(420, 458)),
    "archive-of-sins": district(spot(650, 385), 180, 110, spot(650, 458)),
    ironworks: district(spot(870, 385), 180, 110, spot(870, 458)),
    "burning-tombs": district(spot(1095, 390), 180, 110, spot(1095, 458)),
  },
};
