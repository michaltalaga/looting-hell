import type { Beside, GroundPoint, Standing } from "./ground";
import { besideOf, turnToward } from "./ground";
import type { BuildingLife, Doing, Gathering, Post, Seat } from "./gathering";
import type { RoadPlot } from "./roadPlan";

/** What the camp needs to know of a fighter to give them something to do. */
export interface CampFighter {
  readonly id: string;
  readonly recruitId: string;
  readonly leads: boolean;
  /** Whether they are hurt and miss battles. */
  readonly recovering: boolean;
  /** Whether they wait for wages the band couldn't pay. */
  readonly owed: boolean;
}

/** A building that stands, and what goes on there. */
export interface LivelyPlace {
  readonly plot: RoadPlot;
  readonly level: number;
  readonly life: BuildingLife;
}

/** Where a fighter is and what they do. */
export interface Placement extends Standing {
  readonly id: string;
  readonly doing: Doing;
}

export interface Arrangement {
  readonly fighters: readonly Placement[];
  /** The beds put out: one for each of the wounded, and one kept ready at a healer's. */
  readonly beds: readonly Standing[];
}

/** So many fit fighters stay at the gathering place before any go off to the buildings, and of the rest one in this many may. */
const KEPT_TOGETHER = 4;
const ONE_IN = 2;
/** Where somebody looking after the wounded kneels: beside the middle of a bed, facing it. */
const AT_BEDSIDE: Beside = { x: 0.95, out: 0.35, turn: -90 };
/** How far apart further people stand once every seat is taken, in metres, and how many to a row. */
const OVERFLOW = { apart: 1.3, perRow: 8, front: -6.8 } as const;

/**
 * Gives each of the band something to do that fits how they are: the wounded lie at the healer's, or at the
 * gathering place while there is none, and somebody looks after them; some are at the buildings that suit them;
 * the rest keep company where the band gathers, in groups that fill one after another, and whoever is owed
 * wages has their arms folded. Someone joining at the band's end leaves the others where they were.
 */
export function arrangeBand(band: readonly CampFighter[], gathering: Gathering, places: readonly LivelyPlace[]): Arrangement {
  const hurt = band.filter((fighter) => fighter.recovering);
  const fit = band.filter((fighter) => !fighter.recovering);
  const beds = bedsFor(hurt.length, gathering, places);
  const leaders = fit.filter((fighter) => fighter.leads).slice(0, 1);
  const free = fit.filter((fighter) => !leaders.includes(fighter));
  const carers = hurt.length > 0 ? free.slice(0, 1) : [];
  const posted = postsTaken(free.filter((fighter) => !carers.includes(fighter)), places);
  const gathered = free.filter((fighter) => !carers.includes(fighter) && !posted.has(fighter.id));
  const bedside = roomiest(beds.map((bed) => besideOf(bed, AT_BEDSIDE)), beds);
  return {
    beds,
    fighters: [
      ...leaders.map((fighter) => placed(fighter, gathering.leader, gathering.leader.doing)),
      ...hurt.flatMap((fighter, index) => (beds[index] ? [placed(fighter, beds[index], "lie")] : [])),
      ...carers.flatMap((fighter) => (bedside ? [placed(fighter, bedside, "tend")] : [])),
      ...free.flatMap((fighter) => posted.get(fighter.id) ?? []),
      ...seated(gathered, gathering),
    ],
  };
}

/** A bed for each of the wounded, at the healer's first; one is always ready there. */
function bedsFor(wounded: number, gathering: Gathering, places: readonly LivelyPlace[]): readonly Standing[] {
  const healers = places.flatMap(({ plot, life }) => (life.beds ?? []).map((bed) => besideOf(plot, bed, plot.scale)));
  const ready = healers.length > 0 ? 1 : 0;
  const known = [...healers, ...gathering.beds];
  const count = Math.max(wounded, ready);
  return Array.from({ length: count }, (_, index) => known[index] ?? inOverflow(index - known.length));
}

/** The spot with the most room round it: at the end of a row of beds, not between two, where whoever kneels hides somebody lying down. */
function roomiest(spots: readonly Standing[], beds: readonly GroundPoint[]): Standing | undefined {
  // Each spot is by a bed of its own, which is always the nearest: how near the next one is tells how much room there is.
  const room = (spot: Standing) => beds.map((bed) => Math.hypot(bed.x - spot.x, bed.z - spot.z)).toSorted((one, other) => one - other)[1] ?? Infinity;
  return spots.toSorted((one, other) => room(other) - room(one))[0];
}

/** Who has gone off to a building, and what they do there. */
function postsTaken(fighters: readonly CampFighter[], places: readonly LivelyPlace[]): ReadonlyMap<string, Placement> {
  const open = places.flatMap(({ plot, level, life }) => (life.posts ?? []).filter((post) => isThere(post, level)).map((post) => ({ post, at: besideOf(plot, post, plot.scale) })));
  const taken = new Map<string, Placement>();
  fighters.forEach((fighter, index) => {
    // Counted along the band, so that hiring somebody never calls back one who is away.
    const mayGo = Math.floor(Math.max(0, index + 1 - KEPT_TOGETHER) / ONE_IN);
    if (taken.size >= mayGo) return;
    const found = open.findIndex(({ post }) => post.suits.includes(fighter.recruitId));
    const [place] = found === -1 ? [] : open.splice(found, 1);
    if (place) taken.set(fighter.id, placed(fighter, place.at, place.post.doing));
  });
  return taken;
}

const isThere = (post: Post, level: number) => level > 0 && (post.levels?.includes(level) ?? true);

function seated(fighters: readonly CampFighter[], gathering: Gathering): readonly Placement[] {
  const taken = fighters.map((_, index) => gathering.seats[index]);
  return fighters.map((fighter, index) => {
    const seat = taken[index];
    if (!seat) return placed(fighter, inOverflow(index - gathering.seats.length), "stand");
    const inCompany = taken.some((other) => other !== seat && other?.group === seat.group);
    return placed(fighter, facingGroup(seat, gathering.groups), inCompany ? seat.doing : seat.alone);
  });
}

function facingGroup(seat: Seat, groups: Readonly<Record<string, GroundPoint>>): Standing {
  const middle = groups[seat.group];
  return { x: seat.x, z: seat.z, turn: seat.turn ?? (middle ? turnToward(seat, middle) : 0) };
}

/** Someone owed wages stands about with their arms folded, whatever the others do. */
function placed(fighter: CampFighter, at: Standing, doing: Doing): Placement {
  return { id: fighter.id, x: at.x, z: at.z, turn: at.turn, doing: fighter.owed && ON_THEIR_FEET.has(doing) ? "fold-arms" : doing };
}

const ON_THEIR_FEET: ReadonlySet<Doing> = new Set(["stand", "talk", "nod", "drink", "lean", "hammer", "drill"]);

/** Places in front of all the rest, for a band larger than its gathering place was laid out for. */
function inOverflow(index: number): Standing {
  const across = index % OVERFLOW.perRow;
  const row = Math.floor(index / OVERFLOW.perRow);
  return { x: (across - (OVERFLOW.perRow - 1) / 2) * OVERFLOW.apart + (row % 2) * (OVERFLOW.apart / 2), z: OVERFLOW.front - row * OVERFLOW.apart, turn: 0 };
}
