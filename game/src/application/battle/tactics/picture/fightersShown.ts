import type { BattleFighter, BattleFighterId, BattleState } from "../../../../domain/battle/battleState";
import { isStanding } from "../../../../domain/battle/battleState";
import type { Blow } from "../../../../domain/battle/blow";
import { letGoAt } from "../../../../domain/battle/blow";
import type { PermitShown } from "../../../../domain/battle/permit";
import type { Find } from "../../../../domain/battle/plunder";
import { carriedBy, inBothHands } from "../../../../domain/battle/plunder";
import { hasPrize } from "../../../../domain/battle/prize";
import type { FighterKind } from "../../../../domain/model/fighterKind";
import type { Activity, BlowShown, FighterShown, GuiseShown, LoadShown } from "../../../view/battle/battlePicture";
import { ailsShown } from "./ailsShown";

/** What it takes to know how the people of a battle look. */
export interface PeopleOfBattle {
  /** The side the player commands. */
  readonly sideId: string;
  /** What kind of fighter one on the board is; null for a kind nobody knows. */
  readonly kindOf: (fighter: BattleFighter) => FighterKind | null;
  /** The prop that small finds are carried in; null: it is seen on nobody. */
  readonly pack: string | null;
}

/** What there is of a battle that somebody may have on them. */
type Things = Pick<BattleState, "prize" | "plunder">;

/** A fighter with what there was to carry as it was last shown. */
interface Known extends Things {
  readonly fighter: BattleFighter;
  readonly shown: FighterShown;
  readonly reads: Activity | null;
}

const NOTHING: LoadShown = { pack: null, onBack: null, inArms: null };

/** What goes into a pack, as it leaves the hands free. */
const isSmall = ({ bulk }: Pick<Find, "bulk">): boolean => bulk !== "hands";

/** The fighters of a battle as they are drawn: each the very same one until something about it changes. */
export class FightersShown {
  private readonly people: PeopleOfBattle;
  private readonly known = new Map<BattleFighterId, Known>();

  constructor(people: PeopleOfBattle) {
    this.people = people;
  }

  /** This fighter of the battle as it stands now, and of the permit that is being read in it, if one is. */
  of(fighter: BattleFighter, battle: BattleState, permit: PermitShown | null = null): FighterShown {
    const { prize, plunder } = battle;
    const last = this.known.get(fighter.id);
    const reads = readingOf(permit, fighter);
    if (last?.fighter === fighter && last.reads === reads && last.prize === prize && last.plunder === plunder) return last.shown;
    const shown = { ...this.shown(fighter, battle), ...(reads && { activity: reads }) };
    this.known.set(fighter.id, { fighter, shown, reads, ...(prize && { prize }), ...(plunder && { plunder }) });
    return shown;
  }

  /** Everybody of a battle, those yet to come into it too, and one of the band with each thing they may be seen to carry. */
  cast(battle: BattleState): readonly FighterShown[] {
    const { fighters, prize, plunder, barrier } = battle;
    const bearer = prize && fighters.find(({ sideId }) => sideId === prize.sideId);
    const finder = plunder && fighters.find(({ sideId }) => sideId === plunder.sideId);
    const as = (fighter: BattleFighter, load: Partial<LoadShown>): FighterShown => ({ ...this.of(fighter, battle), load: { ...NOTHING, ...load } });
    return [
      ...[...fighters, ...(barrier?.behind ?? []).map(({ who }) => who)].map((fighter) => this.of(fighter, battle)),
      ...(bearer ? [as(bearer, { onBack: prize.propId })] : []),
      ...(finder && plunder.finds.some(isSmall) ? [as(finder, { pack: this.people.pack })] : []),
      ...(finder ? largeThings(battle).map((inArms) => as(finder, { inArms })) : []),
    ];
  }

  private shown(fighter: BattleFighter, battle: BattleState): FighterShown {
    const { id, name, sideId, at, facing, wounds, woundsLeft, activity, blow } = fighter;
    return {
      id,
      name,
      side: sideId === this.people.sideId ? "own" : "enemy",
      at,
      facing,
      wounds,
      woundsLeft,
      activity,
      blow: blow && blowShown(blow),
      ails: isStanding(fighter) ? ailsShown(fighter) : [],
      isUnloaded: fighter.unloaded !== undefined,
      guise: this.guiseOf(fighter, battle),
      load: this.loadOf(fighter, battle),
      mayFillArms: sideId === battle.plunder?.sideId && largeThings(battle).length > 0,
    };
  }

  private guiseOf(fighter: BattleFighter, { sides }: BattleState): GuiseShown {
    const kind = this.people.kindOf(fighter);
    const warbandTypeId = sides.find(({ id }) => id === fighter.sideId)?.warbandTypeId ?? "";
    return { warbandTypeId, recruitId: fighter.recruitId, figure: kind?.figure ?? null, look: kind?.look ?? null, lastingInjuries: fighter.lastingInjuries ?? [] };
  }

  private loadOf(fighter: BattleFighter, battle: Things): LoadShown {
    return {
      pack: carriedBy(battle, fighter).some(isSmall) ? this.people.pack : null,
      onBack: battle.prize && hasPrize({ prize: battle.prize }, fighter) ? battle.prize.propId : null,
      inArms: inBothHands(battle, fighter)?.propId ?? null,
    };
  }
}

/** What one of those who read a permit does; null for anybody else. */
function readingOf(permit: PermitShown | null, { id }: BattleFighter): Activity | null {
  if (permit?.stage !== "read" || !permit.who.includes(id)) return null;
  return id === permit.by ? "reading" : "readingAlong";
}

function blowShown(blow: Blow): BlowShown {
  const { targetId, swungAt, landsAt, endsAt, shot } = blow;
  return { targetId, swungAt, letsGoAt: letGoAt(blow), landsAt, endsAt, missile: shot?.missile ?? null };
}

/** What there is in a battle to be carried in both arms, by its props. */
function largeThings({ plunder }: Things): readonly string[] {
  return [...new Set((plunder?.finds ?? []).filter((find) => !isSmall(find)).map(({ propId }) => propId))];
}
