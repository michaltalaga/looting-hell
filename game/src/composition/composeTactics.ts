import type { RecordedBattle } from "../application/battle/log/recordBattle";
import { BattlePresenter } from "../application/battle/tactics/picture/battlePresenter";
import { TacticalBattle } from "../application/battle/tactics/tacticalBattle";
import type { LeaveLabels } from "../application/battle/tactics/tacticalSnapshot";
import { COUNT_LOSSES } from "../application/battle/tactics/tacticalSnapshot";
import type { PickedInjury } from "../application/debug/endByHand";
import { EndByHand } from "../application/debug/endByHand";
import type { HeardBattle } from "../application/sound/battleSounds";
import type { TacticalView } from "../application/view/battle/tacticalView";
import { FOES } from "../domain/battle/ports/enemy";
import type { BattleReport } from "../domain/contracts/battleReport";
import type { Theme } from "../domain/model/theme";
import type { TacticsScene } from "../presentation/battle/tactics/tacticsScreen";
import type { TacticsTerms } from "./openTactics";
import { openTactics } from "./openTactics";
import { THEME } from "./theme";

/** What leads on from a battle that is begun again until it is won. */
const UNTIL_WON: LeaveLabels = { won: COUNT_LOSSES, lost: "Try again" };

/** What only the host can give a turn-based battle: what it is fought with (the roster sent in, the dice), where the panels go, and what to do with the report. */
export interface TacticsHost extends Omit<TacticsTerms, "theme"> {
  readonly view: TacticalView;
  /** Called once the player leaves the field, with the battle's report. */
  readonly finish: (report: BattleReport) => void;
  /** What the button that leaves the field says; counting the losses, which comes next in a campaign, or beginning again where that comes of a defeat, unless told otherwise. */
  readonly leaveLabels?: LeaveLabels;
  /** What to pick from for whoever falls, for a player who may end the battle as they like. Without it, only fighting or leaving ends it. */
  readonly injuries?: readonly PickedInjury[] | null;
  /** Whether the player may go back to earlier moments of the battle; not unless told so. */
  readonly goesBack?: boolean;
  /** Defaults to the looting Hell theme. */
  readonly theme?: Theme;
}

/** A battle ready to be shown. */
export interface ComposedTactics {
  /** The battle itself, for whoever starts it or asks after it. */
  readonly battle: TacticalBattle;
  /** What a screen shows of it. */
  readonly shown: TacticsScene;
  /** What is heard of it. */
  readonly heard: HeardBattle;
  /** What is written down of it. */
  readonly recorded: RecordedBattle;
}

/** The turn-based battle's composition root for a player with a screen: the battle as `openTactics` sets it up, and what shows it and takes the player's orders. */
export function composeTactics(host: TacticsHost): ComposedTactics {
  const theme = host.theme ?? THEME;
  const leaveLabels = host.leaveLabels ?? (host.encounter?.untilWon ? UNTIL_WON : undefined);
  const { session, bus, sideId, rivalPlayer, space, terrain, props, report } = openTactics({ ...host, theme });
  const battle = new TacticalBattle({
    session,
    bus,
    sideId,
    computer: rivalPlayer,
    kinds: [...theme.warbandTypes, { id: FOES, recruits: theme.foes }],
    view: host.view,
    ...(host.injuries ? { endByHand: new EndByHand(host.injuries) } : {}),
    ...(host.encounter ? { title: host.encounter.name } : {}),
    ...(leaveLabels ? { leaveLabels } : {}),
    currency: theme.skin.currencyName,
    goesBack: host.goesBack ?? false,
    finish: (ended, course) => host.finish(report(ended, course)),
  });
  const shown = { battle: new BattlePresenter(battle, { props, ...(theme.pack ? { pack: theme.pack } : {}) }), space, props, parts: theme.parts ?? [] };
  return { battle, shown, heard: { battle, terrain, props, equipment: theme.equipment }, recorded: { session, bus } };
}
