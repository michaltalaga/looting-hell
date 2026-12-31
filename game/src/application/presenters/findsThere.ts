import type { CampaignState } from "../../domain/model/campaign";
import type { FindDefinition } from "../../domain/model/find";
import { toldOf } from "../../domain/model/find";
import type { CampaignContext } from "../campaignContext";
import { drolleriesNow } from "../drolleries/drolleries";
import type { FindModel } from "../view/findModel";

/** All that the camp's stray may have brought at some time, some of it from each of the dead, and what of it he is after as the campaign stands. Whether he can get at it in the camp now is up to what stands there. */
export function findsThere(state: CampaignState, context: CampaignContext): readonly FindModel[] {
  const there = new Set(drolleriesNow(state, context));
  const dead = state.warband.dead ?? [];
  return (context.theme.finds ?? []).flatMap((find) => (find.ofTheDead ? dead : [null]).map((whose) => ({ ...findOf(find, whose), isWanted: there.has(find.drollery) })));
}

const findOf = ({ id, name, story }: FindDefinition, whose: { readonly id: string; readonly name: string } | null): Omit<FindModel, "isWanted"> => ({
  id: whose ? `${id} ${whose.id}` : id,
  kind: id,
  name: toldOf(name, whose?.name ?? ""),
  story: toldOf(story, whose?.name ?? ""),
  opens: "What the dog dragged in",
  whose: whose?.id ?? null,
});
