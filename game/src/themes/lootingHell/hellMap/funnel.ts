import url from "./funnel.webp";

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

/** The front edges of the levels, from the left: each is where one level ends and the wall down to the next begins. */
const RIMS = {
  outskirts: [spot(60, 262), spot(210, 293), spot(420, 316), spot(768, 322), spot(1110, 316), spot(1328, 290), spot(1480, 258)],
  dis: [spot(282, 440), spot(513, 458), spot(770, 464), spot(1008, 459), spot(1262, 440)],
  river: [spot(378, 568), spot(557, 602), spot(770, 616), spot(986, 603), spot(1172, 572)],
  ditches: [spot(545, 792), spot(649, 820), spot(770, 830), spot(882, 824), spot(1000, 800)],
  bottom: [spot(690, 1015), spot(900, 1015)],
} as const;

/** A level from the edge of the one over it down to its own. */
const between = (above: readonly Spot[], below: readonly Spot[]): readonly Spot[] => [...above, ...below.toReversed()];

const district = (middle: Spot, wide: number, high: number, named: Spot) => ({ outline: oval(middle, wide, high), name: { ...named, wide: STRIP } });

/** The picture, and where each level and district of `content/hell.json` is on it. */
export const FUNNEL = {
  url,
  wide: 1536,
  high: 1024,
  colours: COLOURS,
  levels: {
    outskirts: { outline: oval(spot(768, 210), 1470, 200), name: name(300, 42, 500) },
    dis: { outline: between(RIMS.outskirts, RIMS.dis), name: name(1300, 460, 225), key: spot(770, 417) },
    "river-of-blood": { outline: between(RIMS.dis, RIMS.river), name: name(1236, 580, 280), key: spot(770, 538) },
    "ten-ditches": { outline: between(RIMS.river, RIMS.ditches), name: name(1125, 725, 390), key: spot(770, 722) },
    "the-ice": { outline: between(RIMS.ditches, RIMS.bottom), name: name(985, 905, 500), key: spot(770, 968) },
  },
  districts: {
    "ferry-landing": district(spot(235, 200), 350, 170, spot(230, 262)),
    pawnshops: district(spot(625, 170), 250, 184, spot(585, 276)),
    "indulgence-market": district(spot(835, 185), 200, 150, spot(842, 276)),
    kitchens: district(spot(1075, 175), 250, 220, spot(1096, 282)),
    "mammons-diggings": district(spot(1325, 215), 240, 120, spot(1345, 268)),
    "tax-house": district(spot(420, 390), 180, 110, spot(420, 432)),
    "archive-of-sins": district(spot(650, 385), 180, 110, spot(650, 432)),
    ironworks: district(spot(870, 385), 180, 110, spot(870, 432)),
    "burning-tombs": district(spot(1095, 390), 180, 110, spot(1095, 432)),
  },
};
