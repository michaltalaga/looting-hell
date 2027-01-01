import type { BattleFighter, BattleState } from "../../../../domain/battle/battleState";
import { lyingIn } from "../../../../domain/battle/battleState";
import { isComingOut } from "../../../../domain/battle/comingOut";
import { propsOfThings, thingsLying } from "../../../../domain/battle/thingsLying";
import type { PropDefinition } from "../../../../domain/model/battlefield";
import type { Unsubscribe } from "../../../../domain/ports/eventBus";
import type { BarrierShown, BattlePicture, FighterShown } from "../../../view/battle/battlePicture";
import type { AimShown, BattleCast, BattleMoment, BattleToShow, PointedAt } from "../../../view/battle/battleToShow";
import type { BoardIntent, TacticalIntent } from "../../../view/battle/tacticalIntent";
import type { Aim } from "../fighterMoves";
import type { TacticalBattle } from "../tacticalBattle";
import { listed } from "../../../presenters/words";
import { pointsTold, whyNotTold } from "../pointsTold";
import { momentOf } from "./battleMoments";
import { boardShown } from "./boardShown";
import { FightersShown } from "./fightersShown";

const PERCENT = 100;

/** What of its theme a battle is drawn with. */
export interface DrawnWith {
  readonly props: readonly PropDefinition[];
  /** The prop that small finds are carried in; none: it is seen on nobody. */
  readonly pack?: string;
}

/** Says of a battle what there is to see of it, in plain terms that know nothing of its rules. */
export class BattlePresenter implements BattleToShow {
  private readonly battle: TacticalBattle;
  private readonly props: readonly PropDefinition[];
  private readonly fighters: FightersShown;

  constructor(battle: TacticalBattle, { props, pack }: DrawnWith) {
    this.battle = battle;
    this.props = props;
    this.fighters = new FightersShown({ sideId: battle.sideId, kindOf: (fighter) => battle.kindOf(fighter), pack: pack ?? null });
  }

  get picture(): BattlePicture {
    const { battle } = this;
    const { shown, selection, active, atRest, bound, followed, isPaused, signs } = battle;
    return {
      phase: battle.state.phase,
      isPaused,
      clock: shown.clock,
      board: boardShown(shown.board, this.props),
      openDoors: shown.openDoors ?? [],
      fighters: shown.fighters.map(this.asShown),
      fallen: lyingIn(shown).map(this.asShown),
      things: thingsLying(shown),
      barrier: barrierShown(shown),
      signs,
      picked: battle.pickedNow,
      turn: battle.turn,
      asks: battle.asks,
      lookedAt: selection,
      followed,
      active,
      atRest,
      bound,
      lastSeen: battle.lastSeenAt,
    };
  }

  get cast(): BattleCast {
    const { battle } = this.battle.state;
    return { fighters: this.fighters.cast(battle), things: propsOfThings(battle) };
  }

  goOn(seconds: number): void {
    this.battle.frame(seconds);
  }

  pointAt(considered: BoardIntent | null): PointedAt {
    const { battle } = this;
    battle.considers(considered);
    const { highlights, pointedFighter, pointedFind, isAtThing, isAtBarrier, whyNot } = battle;
    const spends = pointedFighter ? highlights.aims.find(({ fighterId }) => fighterId === pointedFighter.id)?.points : highlights.way?.points;
    return { highlights, aims: highlights.aims.map((aim) => aimShown(aim, battle.shown.fighters)), fighter: pointedFighter && this.asShown(pointedFighter), spends: spends ?? 0, refused: whyNot && whyNotTold(whyNot), findId: pointedFind, isThing: isAtThing, isBarrier: isAtBarrier };
  }

  lookOverGround(looking: boolean): void {
    this.battle.lookOverGround(looking);
  }

  handle(intent: TacticalIntent): void {
    this.battle.handle(intent);
  }

  listen(listener: (moment: BattleMoment) => void): Unsubscribe {
    return this.battle.listen((event) => {
      const moment = momentOf(event, this.battle.state.battle);
      if (moment) listener(moment);
    });
  }

  private readonly asShown = (fighter: BattleFighter): FighterShown => this.fighters.of(fighter, this.battle.state.battle, this.battle.state.permit?.shown);
}

function barrierShown(battle: BattleState): BarrierShown | null {
  const { barrier, fighters } = battle;
  if (!barrier) return null;
  const { propId, door, holds, holdsStill, struckFrom = null } = barrier;
  return {
    propIds: [propId, ...(door ? [door.in] : [])],
    door: door ? { propId: door.propId, isOpen: fighters.some((fighter) => isComingOut(battle, fighter)) } : null,
    left: holdsStill / holds,
    struckFrom,
  };
}

function aimShown({ fighterId, odds: { weapon, hitChance, damage: { least, most } }, points, heardFrom, alsoStruck = [] }: Aim, inSight: readonly BattleFighter[]): AimShown {
  const chance = `${Math.round(hitChance * PERCENT)}%`;
  const damage = least === most ? `${least}` : `${least} to ${most}`;
  const others = inSight.filter(({ id }) => alsoStruck.includes(id)).map(({ name }) => name);
  return { fighterId, also: others.length > 0 ? `Also hits ${listed(others)}` : null, chance, cost: points > 0 ? pointsTold(points) : null, details: `${weapon.name}: hits ${chance} of the time, ${damage} damage, heard ${heardFrom} away` };
}
