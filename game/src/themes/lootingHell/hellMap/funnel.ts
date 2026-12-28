import bareUrl from "./bare.webp";
import url from "./funnel.webp";
import rollUrl from "./roll.webp";

/**
 * Hell as Botticelli drew it for Dante (about 1485): a funnel cut open, its levels one below another. Its spots are
 * those of the picture, read off it by eye: a new picture needs them anew.
 */

/** A spot on the picture, in its own points. */
interface Spot {
  readonly x: number;
  readonly y: number;
}

const spot = (x: number, y: number): Spot => ({ x, y });

const name = (x: number, y: number, wide: number) => ({ x, y, wide });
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
  url,
  bareUrl,
  rollUrl,
  wide: 1536,
  high: 1024,
  colours: COLOURS,
  /** Each is unrolled down to its own front edge, before the wall to the next begins; the less is left, the thinner the roll. */
  levels: {
    outskirts: { name: name(300, 42, 500), foot: 326, roll: 150 },
    dis: { name: name(1338, 405, 190), foot: 464, roll: 138 },
    "river-of-blood": { name: name(1236, 556, 280), foot: 618, roll: 124 },
    "ten-ditches": { name: name(1125, 725, 390), foot: 834, roll: 104 },
    "the-ice": { name: name(985, 905, 500), foot: 1024 },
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
