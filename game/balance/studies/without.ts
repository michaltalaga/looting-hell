import type { FundsReason } from "../../src/domain/model/campaign.ts";
import type { RandomSource } from "../../src/domain/ports/randomSource.ts";
import type { Ranged } from "../numbers/ranges.ts";
import { mean, shareOf, strays, sum } from "../numbers/ranges.ts";
import type { CampaignTale, Gold } from "../play/job.ts";
import { wentBroke } from "./campaigns.ts";

/** How often the campaigns are drawn anew by lot, to see how sure the gold missed is. */
const DRAWS = 200;
/** Up to what share of all that a mission brings in a band can go short of and hardly notice, and from what share on it can't do without, even if it doesn't go broke. */
const HARDLY_ANY = 0.05;
const A_MUST = 0.2;
/** Gold put into buildings, or got back out of them, is neither earned nor lost. */
const BUILDINGS: readonly FundsReason[] = ["raise", "salvage"];

/** Whether a band misses a type of fighter it can't have: who is a must leaves no choice, and who isn't missed is of no use, or does only what others do as well. */
export type Missed = "not missed" | "missed" | "a must" | "can't tell yet";

/** What became of bands that had to make do without a type of fighter, beside the same bands with everybody. */
export interface WithoutStudy {
  readonly typeId: string;
  readonly name: string;
  /** On how many of the missions of a band that may have anybody one of them goes. */
  readonly goes: number;
  readonly broke: Ranged;
  readonly won: number;
  /** How much less gold a mission leaves the band once everybody is paid, healed and replaced, as a share of all that a mission brings in: below nothing where it does better without. */
  readonly lost: Ranged;
  readonly missed: Missed;
}

/** What a band loses without fighters of this type, by campaigns played with the same dice: `usual` with everybody, `without` without them, in the same order. */
export function studyWithout({ typeId, name }: { readonly typeId: string; readonly name: string }, usual: readonly CampaignTale[], without: readonly CampaignTale[], random: RandomSource): WithoutStudy {
  const gone = usual.flatMap(({ missions }) => missions);
  const income = mean(gone.map(({ gold }) => sum(Object.values(gold).filter((amount) => amount > 0))));
  const pairs = usual.flatMap((tale, at) => (without[at] ? [leftByAMission(tale) - leftByAMission(without[at])] : []));
  const lostIn = (of: readonly number[]) => mean(of) / Math.max(1, income);
  const [range] = strays(pairs, DRAWS, random, (drawn) => [lostIn(drawn)]);
  const lost: Ranged = { value: lostIn(pairs), low: range?.low ?? -Infinity, high: range?.high ?? Infinity };
  const [brokeWith, broke] = [usual, without].map((tales) => shareOf(tales.filter(wentBroke).length, tales.length)) as [Ranged, Ranged];
  return {
    typeId,
    name,
    goes: mean(gone.map(({ team }) => (team.some((fighter) => fighter.typeId === typeId) ? 1 : 0))),
    broke,
    won: mean(without.flatMap(({ missions }) => missions.map(({ isWon }) => (isWon ? 1 : 0)))),
    lost,
    missed: broke.low > brokeWith.high ? "a must" : missedBy(lost),
  };
}

function missedBy({ low, high }: Ranged): Missed {
  if (high <= HARDLY_ANY) return "not missed";
  if (low >= A_MUST) return "a must";
  return low > 0 ? "missed" : "can't tell yet";
}

/** What a mission of this campaign left the band on average. Wages it still owes at the end were earned by nobody, so they count as spent. */
function leftByAMission({ missions }: CampaignTale): number {
  const earned = sum(missions.flatMap(({ gold, home }) => [gold, home.gold]).map(withoutBuildings));
  return (earned - (missions.at(-1)?.home.owed ?? 0)) / Math.max(1, missions.length);
}

const withoutBuildings = (gold: Gold) => sum(Object.entries(gold).filter(([kind]) => !BUILDINGS.some((building) => building === kind)).map(([, amount]) => amount));
