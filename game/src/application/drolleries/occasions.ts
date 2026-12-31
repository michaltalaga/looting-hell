import { isMissionDone } from "../../domain/model/aftermath";
import type { CampaignState } from "../../domain/model/campaign";
import { hasDone, swappedIn } from "../../domain/model/warband";
import type { CampaignContext } from "../campaignContext";
import { dangerOf, MOST_DANGER } from "../danger";
import { chosenMission } from "../queries";

/** When there may be something to see of a drollery, which names it in the content (`needs`, `suits`). A new one is a new entry in the list of them. */
export interface Occasion {
  readonly id: string;
  /** What there has to be, for an admin, as in "Needs …". */
  readonly name: string;
  readonly isNow: (state: CampaignState, context: CampaignContext) => boolean;
}

/** Somebody of the band lies in the cemetery. */
const GRAVE: Occasion = { id: "grave", name: "a grave", isNow: ({ warband }) => (warband.dead ?? []).length > 0 };

/** How many battles it takes to know one's way about. */
const A_FEW_BATTLES = 3;
/** The band knows how things go by now, so that something new may come up. */
const SEASONED: Occasion = { id: "seasoned", name: `${A_FEW_BATTLES} battles behind the band`, isNow: ({ warband }) => warband.battlesPlayed >= A_FEW_BATTLES };

/** Somebody came home from the last battle with their arms round something large, whether it is theirs to sell or somebody waits for it. */
const LADEN: Occasion = {
  id: "laden",
  name: "a raid that brought something large",
  isNow({ lastAftermath: last }, { theme, missions }) {
    if (!last) return false;
    const isLarge = (lootId: string) => theme.loot.find(({ id }) => id === lootId)?.carried?.bulk === "hands";
    const wasBrought = isMissionDone(last) && last.missionId != null && missions.mission(last.missionId)?.objective?.type === "bring";
    return wasBrought || last.loot.some(({ lootId, by }) => by !== undefined && isLarge(lootId));
  },
};

/** Nobody died in the last battle, so that there is something to smile at. */
const NOBODY_DIED: Occasion = { id: "nobody-died", name: "a battle nobody died in", isNow: ({ lastAftermath: last }) => last !== null && !last.fighters.some(({ died }) => died) };

/** Nobody of the band has been put to bed in hell by mistake so far, or everybody would come to expect it; nor while the band is new, as after the fight for the gate, when the player doesn't know yet who is who. */
const NOBODY_FETCHED_YET: Occasion = {
  id: "nobody-fetched-yet",
  name: `${SEASONED.name}, and nobody brought home from a bed in Hell yet`,
  isNow(state, context) {
    const { warband } = state;
    return SEASONED.isNow(state, context) && !swappedIn(warband) && !context.theme.missions.some(({ id, rescue }) => rescue && hasDone(warband, id));
  },
};

/** From so much danger on, a mission is one of those that everybody in camp has their own thoughts about. */
const DANGEROUS = MOST_DANGER - 1;

/** The mission that a team is picked for has more guards, or worse ones, than most. */
const DANGEROUS_MISSION: Occasion = {
  id: "dangerous-mission",
  name: "a dangerous mission",
  isNow: (state, context) => {
    const mission = state.phase === "muster" ? chosenMission(context, state) : null;
    return mission !== null && dangerOf(mission.guards, context) >= DANGEROUS;
  },
};

/** Every occasion there is today. */
export const OCCASIONS: readonly Occasion[] = [GRAVE, SEASONED, LADEN, NOBODY_DIED, NOBODY_FETCHED_YET, DANGEROUS_MISSION];
