import type { PickedInjury } from "../application/debug/endByHand";
import { EndByHand } from "../application/debug/endByHand";
import { TacticalBattle } from "../application/battle/tactics/tacticalBattle";
import type { TacticalView } from "../application/battle/tactics/tacticalView";
import type { HeardBattle } from "../application/sound/battleSounds";
import { FOES } from "../domain/battle/ports/enemy";
import type { GridSpace } from "../domain/battle/ports/gridSpace";
import type { BattleReport } from "../domain/contracts/battleReport";
import type { PropDefinition } from "../domain/model/battlefield";
import type { PartDefinition } from "../domain/model/look";
import type { Theme } from "../domain/model/theme";
import { LOOTING_HELL } from "../themes/lootingHell/lootingHellTheme";
import type { TacticsTerms } from "./openTactics";
import { openTactics } from "./openTactics";

/** What only the host can give a turn-based battle: what it is fought with (the roster sent in, the dice), where the panels go, and what to do with the report. */
export interface TacticsHost extends Omit<TacticsTerms, "theme"> {
  readonly view: TacticalView;
  /** Called once the player leaves the field, with the battle's report. */
  readonly finish: (report: BattleReport) => void;
  /** What the button that leaves the field says; counting the losses, which comes next in a campaign, unless told otherwise. */
  readonly leaveLabel?: string;
  /** What to pick from for whoever falls, for a player who may end the battle as they like. Without it, only fighting or leaving ends it. */
  readonly injuries?: readonly PickedInjury[] | null;
  /** Whether the player may go back to earlier moments of the battle; not unless told so. */
  readonly goesBack?: boolean;
  /** Defaults to the looting Hell theme. */
  readonly theme?: Theme;
}

/** A battle ready to be shown: the battle, its grid, and the scenery and parts its 3D view draws. */
export interface ComposedTactics {
  readonly battle: TacticalBattle;
  readonly space: GridSpace;
  readonly props: readonly PropDefinition[];
  readonly parts: readonly PartDefinition[];
  /** The prop that small finds are carried in. */
  readonly pack?: string;
  /** What is heard of it. */
  readonly heard: HeardBattle;
}

/** The turn-based battle's composition root for a player with a screen: the battle as `openTactics` sets it up, and what shows it and takes the player's orders. */
export function composeTactics(host: TacticsHost): ComposedTactics {
  const theme = host.theme ?? LOOTING_HELL;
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
    ...(host.leaveLabel ? { leaveLabel: host.leaveLabel } : {}),
    currency: theme.skin.currencyName,
    goesBack: host.goesBack ?? false,
    finish: (ended, course) => host.finish(report(ended, course)),
  });
  return { battle, space, props, parts: theme.parts ?? [], ...(theme.pack ? { pack: theme.pack } : {}), heard: { battle, terrain, props, equipment: theme.equipment } };
}
