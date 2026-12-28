import type { Command, CommandHandler } from "./command";
import { accepted, refused } from "./command";

/** Opens the way down from the deepest level of hell the band gets into, once it has found it and keeps the relic that it takes. The relic stays the band's. */
export const openWay: CommandHandler<Extract<Command, { type: "openWay" }>> = (state, { levelId }, context) => {
  if (state.phase === "aftermath" || state.phase === "muster") return refused({ code: "wrongPhase", expected: "map", actual: state.phase });
  const { below } = context.hell.knownTo(state.warband);
  if (!below?.isFound || below.levelId !== levelId) return refused({ code: "unknownWay", levelId });
  if (!below.canOpen) return refused({ code: "wayBarred", lootId: below.barrier.lootId });
  return accepted(state, { type: "wayOpened", levelId });
};
