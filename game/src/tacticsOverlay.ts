import { recordBattle } from "./application/battle/log/recordBattle";
import type { PickedInjury } from "./application/debug/endByHand";
import type { PlayerOptions } from "./application/options/playerOptions";
import type { SoundPlayer } from "./application/view/soundPlayer";
import { battleLooks, battleScreen } from "./composition/battleScreen";
import { FIELDS_FOR, TILES_FOR } from "./composition/battleGrounds";
import { boardLookIn } from "./composition/boardLooks";
import { hearBattle } from "./composition/composeSound";
import { composeTactics } from "./composition/composeTactics";
import { movementOn } from "./composition/movements";
import { terrainsFor } from "./composition/openTactics";
import type { LoggedBattle } from "./domain/battle/battleLine";
import type { BattleEncounter } from "./domain/contracts/battleEncounter";
import type { BattleReadyRoster } from "./domain/contracts/battleReadyRoster";
import type { BattleReport } from "./domain/contracts/battleReport";
import type { BattleLogs } from "./domain/ports/battleLogs";
import type { RepeatableRandom } from "./domain/ports/randomSource";
import { SYSTEM_CLOCK } from "./infrastructure/time/systemClock";
import type { CardOf } from "./presentation/battle/tactics/fighterDetails";
import type { OptionsLink } from "./presentation/options/optionsTray";
import type { SplashListener } from "./presentation/sound/splashSounds";
import { THEME } from "./composition/theme";
import { siteFiles } from "./siteFiles";
import { siteMoves } from "./siteMoves";

/** What a battle's log says of it that only its page knows. */
export type FoughtOn = Omit<LoggedBattle, "startedAt" | "mission" | "sideId" | "movement">;

/** What the camp lends a mission fought over it. */
export interface MissionHost {
  /** When the battle opens; until then it is made ready out of sight. */
  readonly opens?: Promise<void> | undefined;
  readonly random: RepeatableRandom;
  readonly options: PlayerOptions;
  readonly sounds: SoundPlayer;
  /** What this battle's splashes are heard by. */
  readonly announce: SplashListener;
  /** What to pick from for whoever falls, for a player who may end the battle as they like; null for anyone else. */
  readonly injuries: readonly PickedInjury[] | null;
  /** Whether the player may go back to earlier moments of the battle. */
  readonly goesBack: boolean;
  /** The camp's card of one of the team. */
  readonly cardOf: CardOf;
  /** The ways to another page, for a battle that nothing is lost by leaving. */
  readonly links: readonly OptionsLink[];
  /** Where every battle is written down. */
  readonly logs: BattleLogs;
  readonly foughtOn: FoughtOn;
}

/**
 * A mission fought turn by turn, opened over the camp. It is drawn in the game's look, as the trial battle
 * draws it grimdark, and changes with it. Resolves with the battle's report once the player leaves the field; one that can't
 * start leaves nothing lying over the camp.
 */
export async function fightOnBoard(roster: BattleReadyRoster, encounter: BattleEncounter | undefined, { opens, random, options, sounds, announce, injuries, goesBack, cardOf, links, logs, foughtOn }: MissionHost): Promise<BattleReport> {
  // This battle is fought to its end as it began, so how fighters get about isn't offered in its options.
  const { movement: { chosen }, ...offered } = options;
  const { battlefield = { props: [], terrains: [] } } = THEME;
  const movement = movementOn({ ...battlefield, terrains: terrainsFor(encounter, battlefield.terrains) }, chosen.id);
  const looks = (await battleLooks(siteFiles, siteMoves, { tilesOf: TILES_FOR[movement] })).grimdark;
  /** What to put away as the battle is left, in the order it was set up. */
  const setUp: (() => void)[] = [];
  const leave = () => setUp.reverse().forEach((putAway) => putAway());
  try {
    const host = document.body.appendChild(document.createElement("div"));
    setUp.push(() => host.remove());
    const { screen, dispose } = battleScreen(host, { look: boardLookIn(looks, options.look.chosen), warbandTypeId: roster.warbandTypeId, place: encounter?.name ?? "", premise: encounter?.premise, announce, options: offered, links: encounter?.untilWon ? links : [], opens });
    setUp.push(dispose);
    setUp.push(options.look.listen((chosen) => screen.wear(boardLookIn(looks, chosen))));
    screen.offerDetails(cardOf);
    return await new Promise((resolve) => {
      const tactics = composeTactics({
        roster,
        ...(encounter ? { encounter } : {}),
        fields: FIELDS_FOR[movement](THEME),
        view: screen,
        random,
        pace: () => options.pace.chosen,
        injuries,
        goesBack,
        finish: resolve,
      });
      setUp.push(hearBattle(screen, tactics, sounds, opens));
      setUp.push(recordBattle(tactics.recorded, { ...foughtOn, mission: encounter?.name ?? null, sideId: tactics.battle.sideId, movement }, logs, SYSTEM_CLOCK));
      setUp.push(tactics.battle.start());
    });
  } finally {
    leave();
  }
}
