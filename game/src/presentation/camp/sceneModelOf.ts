import type { CampScreenModel, RosterRowModel } from "../../application/view/viewModel";
import type { CampSceneModel, CampTarget, SceneFighter } from "./campScene";

/** What the scene shows of the camp's model. */
export function sceneModelOf(model: CampScreenModel, selected: CampTarget | null): CampSceneModel {
  return {
    place: model.place,
    buildings: model.improvements.map((improvement) => ({
      id: improvement.improvementId,
      name: improvement.name,
      kindName: improvement.kindName,
      status: improvement.status,
      level: improvement.level,
      maxLevel: improvement.maxLevel,
      raised: improvement.raised,
      levelLabel: improvement.levelLabel,
      relics: improvement.relics,
      waiting: improvement.waiting,
      comer: improvement.comer,
    })),
    band: model.roster.map(sceneFighterOf),
    dead: model.dead.map(sceneFighterOf),
    lastBattle: model.lastBattle,
    missions: model.missions,
    gate: model.toMap && { name: model.gateName, leadsTo: model.toMap.label },
    tally: model.tally,
    drolleries: model.drolleries,
    notices: model.notices,
    finds: model.finds,
    stowed: model.stowed,
    selected,
  };
}

function sceneFighterOf({ fighterId, recruitId, lastingInjuries, figure, recovering, owed, level, advances, wounds, epitaph }: RosterRowModel): SceneFighter {
  return { id: fighterId, recruitId, lastingInjuries, figure, recovering, owed, level, advances, wounds, epitaph };
}
