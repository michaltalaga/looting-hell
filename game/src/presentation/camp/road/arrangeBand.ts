import type { Beside, GroundPoint, Standing } from "./ground";
import { besideOf, turnToward } from "./ground";
import { isThere } from "./gathering";
import type { BuildingLife, Doing, Gathering, Post, Seat, Stop } from "./gathering";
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
  /** Whether nothing is being built or torn down there. */
  readonly isWhole: boolean;
}

/** Which place in the camp somebody has: of what, such as the beds, the seats or a building by its id, and which of those. */
interface Spot {
  readonly of: string;
  readonly nth: number;
}

/** Where somebody in the camp is and what they do. */
export interface Placement extends Stop {
  readonly id: string;
  /** Where they go from there, one after another, before they come back to it; without any, they stay. */
  readonly round?: readonly Stop[];
  /** Where they go only when they are asked to, to show what they do there. */
  readonly whenAsked?: readonly Stop[];
}

interface FighterPlacement extends Placement {
  readonly spot: Spot;
}

/** Where all of the band are. */
export interface BandArrangement {
  readonly fighters: readonly FighterPlacement[];
  /** The places at the buildings that somebody could take. */
  readonly posts: readonly Spot[];
  /** The beds put out: one for each of the wounded, and one kept ready at a healer's. */
  readonly beds: readonly Standing[];
  /** Where somebody looks after each of the wounded, the one with the most room first; none while nobody is hurt. */
  readonly bedsides: readonly Stop[];
}

/** Where everybody in the camp is: the band, and those who live there (`arrangeVillagers.ts`), under ids that no fighter has. */
export interface Arrangement extends Pick<BandArrangement, "beds"> {
  readonly fighters: readonly Placement[];
  readonly villagers: readonly Placement[];
}

const LEADER = "leader";
const BED = "bed";
const BEDSIDE = "bedside";
const SEAT = "seat";
/** The places whose people are missed there least, the least first. */
const MISSED: readonly string[] = [BEDSIDE, SEAT];
/** A camp nobody has come to yet. */
export const NOBODY_YET: BandArrangement = { fighters: [], posts: [], beds: [], bedsides: [] };

/** So many fit fighters stay at the gathering place before any go off to the buildings, and of the rest one in this many may. */
const KEPT_TOGETHER = 4;
const ONE_IN = 2;
/** Where somebody looking after the wounded kneels: beside the middle of a bed, facing it. */
const AT_BEDSIDE: Beside = { x: 0.95, out: 0.35, turn: -90 };
/** Where they stand and watch over the wounded now and then, from where they kneel. */
const STEPPED_BACK: Beside = { x: 1.1, out: -1, turn: 40 };
/** Rows in front of all the rest, for a band larger than its gathering place was laid out for: how far apart they stand in a row, how far the rows, and how far before the camp's middle the first one is, in metres. */
interface Rows {
  readonly apart: number;
  readonly perRow: number;
  readonly deep: number;
  readonly front: number;
}
/** Further people, once every seat is taken. */
const STANDING: Rows = { apart: 1.3, perRow: 8, deep: 1.3, front: -6.8 };
/** Further beds, once every one is taken: two bearers bring a stretcher in from a bed's foot, and one of them goes on past its head. */
const LYING: Rows = { apart: 2.4, perRow: 5, deep: 4.7, front: -10.6 };

/**
 * Gives each of the band something to do that fits how they are: the wounded lie at the healer's, or at the
 * gathering place while there is none, and one of the others looks after them unless a villager does; some are at the buildings that suit them;
 * the rest keep company where the band gathers, in groups that fill one after another, and whoever is owed
 * wages has their arms folded. Given how the band was arranged `before`, those whose lot hasn't changed stay where
 * they were, whoever joins, dies, is hurt or gets well: a player looks for them there.
 */
export function arrangeBand(band: readonly CampFighter[], gathering: Gathering, places: readonly LivelyPlace[], before: BandArrangement = NOBODY_YET): BandArrangement {
  const hurt = band.filter((fighter) => fighter.recovering);
  const fit = band.filter((fighter) => !fighter.recovering);
  const leaders = fit.filter((fighter) => fighter.leads).slice(0, 1);
  const free = fit.filter((fighter) => !leaders.includes(fighter));
  const lying = shareOut(hurt, BED, before);
  const beds = bedsFor([...lying.values()], gathering, places);
  const carers = hurt.length > 0 && !isTendedTo(places) ? [free.find(({ id }) => spotBefore(id, before)?.of === BEDSIDE) ?? free[0]].filter((fighter) => fighter !== undefined) : [];
  const posts = openPosts(places);
  const posted = postsTaken(free.filter((fighter) => !carers.includes(fighter)), posts, before);
  const gathered = free.filter((fighter) => !carers.includes(fighter) && !posted.has(fighter.id));
  const bedsides = roomiestFirst([...lying.values()].map((nth) => besideOf(bedAt(nth, gathering, places), AT_BEDSIDE)), beds);
  const watched = [...bedsides, ...bedsides.slice(0, 1).map((bedside) => ({ ...besideOf(bedside, STEPPED_BACK), doing: "stand" as const }))];
  return {
    posts: posts.map(({ spot }) => spot),
    beds,
    bedsides,
    fighters: [
      ...leaders.map((fighter) => placed(fighter, gathering.leader, gathering.leader.doing, { of: LEADER, nth: 0 })),
      ...hurt.map((fighter) => {
        const nth = lying.get(fighter.id) ?? 0;
        return placed(fighter, bedAt(nth, gathering, places), "lie", { of: BED, nth });
      }),
      ...carers.map((fighter) => ({ ...placed(fighter, bedsides[0] as Stop, "tend", { of: BEDSIDE, nth: 0 }), round: watched.slice(1) })),
      ...free.flatMap((fighter) => posted.get(fighter.id) ?? []),
      ...seated(gathered, gathering, before),
    ],
  };
}

/** These fighters by how little they are missed where they are, least first: whoever only waits by a sickbed or sits with the others, then those at the buildings, and their leader last. */
export function leastMissed(fighters: readonly FighterPlacement[]): readonly FighterPlacement[] {
  const missed = ({ spot }: FighterPlacement) => (spot.of === LEADER ? Infinity : MISSED.includes(spot.of) ? MISSED.indexOf(spot.of) : MISSED.length);
  return fighters.toSorted((one, other) => (missed(one) === missed(other) ? 0 : missed(one) - missed(other)));
}

/** Whether some building has a villager who looks after the wounded. */
function isTendedTo(places: readonly LivelyPlace[]): boolean {
  return places.some(({ level, life }) => life.keepers?.some((keeper) => keeper.tends && isThere(keeper, level)));
}

function spotBefore(fighterId: string, { fighters }: BandArrangement): Spot | undefined {
  return fighters.find(({ id }) => id === fighterId)?.spot;
}

/** Which of the places of one sort each of these has: the one they had before, or else the first that nobody has. */
function shareOut(fighters: readonly CampFighter[], of: string, before: BandArrangement): ReadonlyMap<string, number> {
  const kept = new Map(fighters.flatMap(({ id }) => {
    const spot = spotBefore(id, before);
    return spot?.of === of ? [[id, spot.nth] as const] : [];
  }));
  const taken = new Set(kept.values());
  const free = Array.from({ length: fighters.length + taken.size }, (_, nth) => nth).filter((nth) => !taken.has(nth));
  return new Map(fighters.map(({ id }) => [id, kept.get(id) ?? free.shift() ?? 0]));
}

/** The beds put out: those somebody lies in, and one always ready at a healer's. */
function bedsFor(lying: readonly number[], gathering: Gathering, places: readonly LivelyPlace[]): readonly Standing[] {
  const ready = healersBeds(places).length > 0 ? [0] : [];
  return [...new Set([...ready, ...lying])].toSorted((one, other) => one - other).map((nth) => bedAt(nth, gathering, places));
}

/** Where a bed stands: at the healer's, or where the band gathers while there is none, and then wherever there is room for more. */
function bedAt(nth: number, { beds, moreBeds, middle }: Gathering, places: readonly LivelyPlace[]): Standing {
  const healers = healersBeds(places);
  const known = [...(healers.length > 0 ? healers : beds), ...moreBeds];
  return known[nth] ?? inRows(nth - known.length, LYING, middle);
}

function healersBeds(places: readonly LivelyPlace[]): readonly Standing[] {
  return places.flatMap(({ plot, life }) => (life.beds ?? []).map((bed) => besideOf(plot, bed, plot.scale)));
}

/** Where each of the wounded is looked after, those with the most room round them first: at the end of a row of beds, not between two, where whoever kneels hides somebody lying down. */
function roomiestFirst(spots: readonly Standing[], beds: readonly GroundPoint[]): readonly Stop[] {
  // Each spot is by a bed of its own, which is always the nearest: how near the next one is tells how much room there is.
  const room = (spot: Standing) => beds.map((bed) => Math.hypot(bed.x - spot.x, bed.z - spot.z)).toSorted((one, other) => one - other)[1] ?? Infinity;
  return spots.toSorted((one, other) => room(other) - room(one)).map((spot) => ({ ...spot, doing: "tend" }));
}

/** A place at a building that somebody may take. */
interface OpenPost {
  readonly spot: Spot;
  readonly post: Post;
  readonly at: Standing;
}

function openPosts(places: readonly LivelyPlace[]): readonly OpenPost[] {
  return places.flatMap(({ plot, level, life }) => (life.posts ?? []).flatMap((post, nth) => (isThere(post, level) ? [{ spot: { of: plot.id, nth }, post, at: besideOf(plot, post, plot.scale) }] : [])));
}

/** Who has gone off to a building, and what they do there. Whoever sat with the others already leaves them only for a place that wasn't there before. */
function postsTaken(fighters: readonly CampFighter[], posts: readonly OpenPost[], before: BandArrangement): ReadonlyMap<string, FighterPlacement> {
  const takenBy = (fighter: CampFighter, { at, post, spot }: OpenPost) => placed(fighter, at, post.doing, spot);
  const taken = new Map(fighters.flatMap((fighter) => {
    const spot = spotBefore(fighter.id, before);
    const kept = posts.find((post) => isSameSpot(post.spot, spot));
    return kept ? [[fighter.id, takenBy(fighter, kept)] as const] : [];
  }));
  fighters.forEach((fighter, index) => {
    // Counted along the band, so that hiring somebody never calls back one who is away.
    const mayGo = Math.floor(Math.max(0, index + 1 - KEPT_TOGETHER) / ONE_IN);
    if (taken.has(fighter.id) || taken.size >= mayGo) return;
    const isSettled = spotBefore(fighter.id, before)?.of === SEAT;
    const found = posts.find(({ post, spot }) =>
      post.suits.includes(fighter.recruitId) &&
      ![...taken.values()].some((other) => isSameSpot(other.spot, spot)) &&
      !(isSettled && before.posts.some((known) => isSameSpot(known, spot)))
    );
    if (found) taken.set(fighter.id, takenBy(fighter, found));
  });
  return taken;
}

function isSameSpot(one: Spot, other: Spot | undefined): boolean {
  return one.of === other?.of && one.nth === other.nth;
}

function seated(fighters: readonly CampFighter[], gathering: Gathering, before: BandArrangement): readonly FighterPlacement[] {
  const taken = shareOut(fighters, SEAT, before);
  const seats = [...taken.values()].map((nth) => gathering.seats[nth]);
  return fighters.map((fighter) => {
    const nth = taken.get(fighter.id) ?? 0;
    const spot = { of: SEAT, nth };
    const seat = gathering.seats[nth];
    if (!seat) return placed(fighter, inRows(nth - gathering.seats.length, STANDING, gathering.middle), "stand", spot);
    const inCompany = seats.some((other) => other !== seat && other?.group === seat.group);
    return placed(fighter, facingGroup(seat, gathering.groups), inCompany ? seat.doing : seat.alone, spot);
  });
}

function facingGroup(seat: Seat, groups: Readonly<Record<string, GroundPoint>>): Standing {
  const middle = groups[seat.group];
  return { x: seat.x, z: seat.z, turn: seat.turn ?? (middle ? turnToward(seat, middle) : 0) };
}

/** Someone owed wages stands about with their arms folded, whatever the others do. */
function placed(fighter: CampFighter, at: Standing, doing: Doing, spot: Spot): FighterPlacement {
  return { id: fighter.id, spot, x: at.x, z: at.z, turn: at.turn, doing: fighter.owed && ON_THEIR_FEET.has(doing) ? "fold-arms" : doing };
}

const ON_THEIR_FEET: ReadonlySet<Doing> = new Set(["stand", "talk", "nod", "drink", "lean", "forge", "hammer", "drill"]);

function inRows(index: number, { apart, perRow, deep, front }: Rows, middle: GroundPoint = { x: 0, z: 0 }): Standing {
  const across = index % perRow;
  const row = Math.floor(index / perRow);
  return { x: middle.x + (across - (perRow - 1) / 2) * apart + (row % 2) * (apart / 2), z: middle.z + front - row * deep, turn: 0 };
}
