import type { CampaignStudy } from "../studies/campaigns.ts";
import type { BandStudy } from "../studies/studyBand.ts";
import { table } from "./table.ts";
import { JUDGEMENTS, percent, ranged, tenths, whole } from "./words.ts";

/** What the changes made of the numbers that count, beside what they were: the same dice were thrown for both. */
export function comparedText(before: BandStudy, after: BandStudy): string {
  const [was, is] = [before.campaigns[0], after.campaigns[0]];
  const rows = was && is ? NUMBERS.map(([name, say]) => [name, say(was), say(is)]) : [];
  const fighters = after.fighters.flatMap((now) => {
    const then = before.fighters.find(({ typeId }) => typeId === now.typeId);
    const say = ({ worth, cost, wageWorth, wage }: typeof now) => `cost ${cost} ${worth}, paid ${wage.mission} ${wageWorth}`;
    return then && now.hireable && say(then) !== say(now) ? [[now.name, say(then), say(now)]] : [];
  });
  return `# ${after.name}: what the changes do\n${table([["", "as it is", "changed"], ...rows, ...fighters])}`;
}

const NUMBERS: readonly (readonly [string, (study: CampaignStudy) => string])[] = [
  ["Goes broke", ({ broke }) => ranged(broke, percent)],
  ["", ({ brokeIs }) => JUDGEMENTS[brokeIs]],
  ["Something still dear", ({ wanting }) => ranged(wanting, percent)],
  ["", ({ wantingIs }) => JUDGEMENTS[wantingIs]],
  ["Missions won", ({ won }) => percent(won)],
  ["Die on each", ({ died }) => died.toFixed(2)],
  ["Gold at the end, the middle band", ({ homecomings }) => whole(homecomings.at(-1)?.funds.middle ?? 0)],
  ["Fighters at the end", ({ homecomings }) => tenths(homecomings.at(-1)?.fighters ?? 0)],
];
