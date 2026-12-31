import type { CampaignState } from "../../domain/model/campaign";
import type { FindDefinition } from "../../domain/model/find";
import { toldOf } from "../../domain/model/find";
import type { CampaignContext } from "../campaignContext";
import { drolleriesNow } from "../drolleries/drolleries";
import type { FindModel } from "../view/findModel";

/** All that the camp's stray brings as the campaign stands, some of it from each of the dead. Whether he can get at it in the camp now is up to what stands there. */
export function findsThere(state: CampaignState, context: CampaignContext): readonly FindModel[] {
  const there = new Set(drolleriesNow(state, context));
  const dead = state.warband.dead ?? [];
  return (context.theme.finds ?? []).filter(({ drollery }) => there.has(drollery)).flatMap((find) => (find.ofTheDead ? dead.map((whose) => findOf(find, whose)) : [findOf(find, null)]));
}

const findOf = ({ id, name, story }: FindDefinition, whose: { readonly id: string; readonly name: string } | null): FindModel => ({
  id: whose ? `${id} ${whose.id}` : id,
  kind: id,
  name: toldOf(name, whose?.name ?? ""),
  story: toldOf(story, whose?.name ?? ""),
  opens: "What the dog dragged in",
  whose: whose?.id ?? null,
});
