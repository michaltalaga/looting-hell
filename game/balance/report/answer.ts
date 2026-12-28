import type { Change } from "../changes/change.ts";
import { describeChange } from "../changes/change.ts";
import type { Crew } from "../crew/crew.ts";
import type { Options } from "../options.ts";
import { EVERYBODY } from "../options.ts";
import type { WorldWith } from "../play/world.ts";
import type { BandStudy } from "../studies/studyBand.ts";
import { studyBand } from "../studies/studyBand.ts";
import { comparedText } from "./compared.ts";
import { textOf } from "./text.ts";
import { notUsed } from "./notUsed.ts";

/** Studies what was asked for, one warband after another, and says what was found: with changes, the game as it is beside the game as it would be. */
export async function answer(crew: Crew, worldWith: WorldWith, options: Options, onStudied: (what: string, done: number, all: number) => void = () => undefined): Promise<string> {
  const { warbandIds, changes, fights, campaigns, missions, styleIds, without, seed, asJson } = options;
  const world = worldWith(changes);
  const { warbandTypes } = world.context(world.dice(seed)).theme;
  const all = warbandTypes.map(({ id }) => id);
  const unknown = warbandIds.filter((id) => !all.includes(id));
  if (unknown.length > 0) throw new Error(`No warband is called ${unknown.join(" or ")}: there are ${all.join(", ")}`);
  const hired = warbandTypes.flatMap(({ recruits }) => recruits.filter(({ hireable }) => hireable).map(({ id }) => id));
  const nobody = without.filter((id) => id !== EVERYBODY && !hired.includes(id));
  if (nobody.length > 0) throw new Error(`Nobody who can be hired is called ${nobody.join(" or ")}: there are ${[...new Set(hired)].join(", ")}`);
  const found: { readonly before: BandStudy | null; readonly after: BandStudy }[] = [];
  for (const warbandId of warbandIds.length > 0 ? warbandIds : all) {
    const study = (tried: readonly Change[], what: string) => studyBand(crew, worldWith, { warbandId, changes: tried, fights, styleIds: campaigns > 0 ? styleIds : [], without: without.includes(EVERYBODY) ? hired : without, campaigns, missions, seed }, (done, jobs) => onStudied(`${warbandId}${what}`, done, jobs));
    found.push({ before: changes.length > 0 ? await study([], ", as it is") : null, after: await study(changes, changes.length > 0 ? ", changed" : "") });
  }
  if (asJson) return JSON.stringify({ changes: changes.map(describeChange), found }, null, 2);
  const texts = found.map(({ before, after }) => [...(before ? [comparedText(before, after)] : []), textOf(after)].join("\n\n"));
  return [...(changes.length > 0 ? [`Changed: ${changes.map(describeChange).join(", ")}`] : []), ...texts, ...notUsed()].join("\n\n");
}
