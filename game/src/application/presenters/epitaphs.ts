import type { CampaignState } from "../../domain/model/campaign";
import type { Death } from "../../domain/model/death";
import { AT_HOME, filledIn, UNWRITTEN } from "../../domain/model/death";
import type { DeadFighter } from "../../domain/model/warband";
import type { CampaignContext } from "../campaignContext";
import { capitalised, inWords, uncapitalised } from "./words";

/** What is written on the graves of the band's dead, by their ids: how each of them really died. Those who died alike take its lines in turn. */
export function epitaphsOf(state: CampaignState, { theme: { epitaphs } }: CampaignContext): ReadonlyMap<string, string> {
  if (!epitaphs) return new Map();
  const deaths = (state.warband.dead ?? []).map((fighter) => ({ id: fighter.id, death: deathOf(fighter) }));
  return new Map(deaths.flatMap(({ id, death }, index) => {
    const lines = epitaphs[death.kind] ?? [];
    const alike = deaths.slice(0, index).filter((other) => other.death.kind === death.kind).length;
    const line = lines[alike % lines.length];
    return line === undefined ? [] : [[id, written(line, death)] as const];
  }));
}

function deathOf({ fellIn }: DeadFighter): Death {
  return fellIn?.death ?? { kind: fellIn ? UNWRITTEN : AT_HOME, of: {} };
}

function written(line: string, { of }: Death): string {
  return capitalised(filledIn(line, (name) => {
    const what = of[name] ?? "";
    return typeof what === "number" ? inWords(what) : uncapitalised(what);
  }));
}
