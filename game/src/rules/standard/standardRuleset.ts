import type { Ruleset } from "../../domain/rules/ruleset";
import { TRAIT_KINDS } from "../battle/traits/traitKinds";
import { ADVANCE_THRESHOLDS, AutomaticChoice, GROWTHS, StatBranches, ThresholdAdvancement } from "./advancement";
import { WAYS_TO_DIE } from "./deaths/waysToDie";
import { AT_ONCE, FewAtATime } from "./drolleries";
import { InjuryHealing } from "./healing";
import { ExperienceRating } from "./rating";
import { INJURY_TABLE } from "./injuries";
import { RisesWithLevels } from "./payScale";
import { AdvancementStep } from "./postBattle/advancementStep";
import { DeathStep } from "./postBattle/deathStep";
import { ExperienceStep, STANDARD_EXPERIENCE } from "./postBattle/experienceStep";
import { InjuryStep } from "./postBattle/injuryStep";
import { LootStep } from "./postBattle/lootStep";
import { MissionRewardStep } from "./postBattle/missionRewardStep";
import { MixUpStep } from "./postBattle/mixUpStep";
import { RecoveryStep } from "./postBattle/recoveryStep";
import { RescueStep } from "./postBattle/rescueStep";
import { SuccessionStep } from "./postBattle/successionStep";
import { STANDARD_UNDERDOG, UnderdogStep } from "./postBattle/underdogStep";
import { PointsPricing } from "./pricing";
import { StandardMuster } from "./standardMuster";
import { MostExperienced } from "./succession";
import { ARMOUR_STATS, ORDINARY_HUMAN, STANDARD_STATS, WEAPON_STATS } from "./stats";
import { LowerLevelsWhenUnpaid, OweWhatIsUnpaid, PerMissionUpkeep } from "./upkeep";

/** The rule of levels: change it with the thresholds or the growths, and every fighter saved before is given their levels anew. */
const LEVELS = "three-levels";

/** The first ruleset: Mordheim-like injuries and experience, missions that pay on success, upkeep and wages per mission. */
export function standardRuleset(): Ruleset {
  const injuries = INJURY_TABLE.map((entry) => entry.injury);
  const advancement = new ThresholdAdvancement({ id: LEVELS, thresholds: ADVANCE_THRESHOLDS, stats: STANDARD_STATS, path: new StatBranches(GROWTHS, STANDARD_STATS), chooser: new AutomaticChoice() });
  const succession = new MostExperienced();
  const healing = new InjuryHealing(injuries);
  const muster = new StandardMuster();
  return {
    id: "standard-1",
    stats: STANDARD_STATS,
    weaponStats: WEAPON_STATS,
    armourStats: ARMOUR_STATS,
    ordinary: ORDINARY_HUMAN,
    pricing: new PointsPricing(),
    traits: TRAIT_KINDS,
    injuries,
    deaths: WAYS_TO_DIE,
    advancement,
    postBattle: [
      new RecoveryStep(healing),
      new InjuryStep(INJURY_TABLE, STANDARD_STATS),
      new DeathStep(WAYS_TO_DIE),
      new ExperienceStep(STANDARD_EXPERIENCE),
      new UnderdogStep(STANDARD_UNDERDOG),
      new AdvancementStep(advancement),
      new SuccessionStep(succession),
      new LootStep(),
      new MissionRewardStep(),
      new RescueStep(),
      new MixUpStep(muster),
    ],
    drolleries: new FewAtATime(AT_ONCE),
    succession,
    pay: new RisesWithLevels(),
    upkeep: new PerMissionUpkeep(),
    arrears: new LowerLevelsWhenUnpaid(),
    wages: new OweWhatIsUnpaid(),
    healing,
    rating: new ExperienceRating(),
    muster,
  };
}
