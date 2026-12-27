import type { TacticalBattle } from "../../../application/battle/tactics/tacticalBattle";
import type { BattleFighter } from "../../../domain/battle/battleState";
import { hasPrize } from "../../../domain/battle/prize";
import type { PartDefinition } from "../../../domain/model/look";
import type { BoardLook } from "../boardLook";
import type { FighterFigure } from "../fighterFigure";
import { bearing } from "../fighterFigure";

/** The battle whose people are drawn, and the parts that say how things are held. */
export interface PeopleOfBattle {
  readonly battle: TacticalBattle;
  readonly parts: readonly PartDefinition[];
}

/** What everybody in a battle is drawn as in one look: their figure, with their lasting injuries and what they have on their back. Each is worked out once. */
export class BattleFigures {
  private readonly people: PeopleOfBattle;
  private readonly look: BoardLook;
  private readonly known = new Map<string, FighterFigure | null>();

  constructor(people: PeopleOfBattle, look: BoardLook) {
    this.people = people;
    this.look = look;
  }

  /** Every figure that may come into sight, enemies' too, and one of the band with the prize on their back. */
  get all(): readonly FighterFigure[] {
    const { fighters, prize } = this.people.battle.state.battle;
    const laden = prize && fighters.find(({ sideId }) => sideId === prize.sideId);
    return [...new Set([...fighters.map((fighter) => this.of(fighter)), laden ? this.of(laden, prize.propId) : null].flatMap((figure) => figure ?? []))];
  }

  /** What a fighter is drawn as, with what it has on its back. */
  of(fighter: BattleFighter, bears = this.borneBy(fighter)): FighterFigure | null {
    const key = [fighter.sideId, fighter.recruitId, ...(fighter.lastingInjuries ?? []), bears].join("/");
    if (!this.known.has(key)) this.known.set(key, this.dress(fighter, bears));
    return this.known.get(key) ?? null;
  }

  /** The address of a fighter's portrait; null where the look has none. */
  portraitOf(fighter: BattleFighter): string | null {
    const figure = this.of(fighter);
    return (figure && this.look.portraitOf?.(figure)) ?? null;
  }

  private dress(fighter: BattleFighter, bears: string | null): FighterFigure | null {
    const { battle, parts } = this.people;
    const warbandTypeId = battle.shown.sides.find((side) => side.id === fighter.sideId)?.warbandTypeId ?? "";
    const fitOf = (partId: string) => parts.find((part) => part.id === partId)?.fit ?? null;
    const kind = battle.kindOf(fighter);
    const figure = this.look.figureOf({ fighter, warbandTypeId, figure: kind?.figure ?? null, look: kind?.look ?? null, fitOf });
    const burden = bears === null ? null : this.look.propModel?.(bears);
    return figure && burden ? bearing(figure, burden) : figure;
  }

  /** The prop that a fighter has on its back; null for none. */
  private borneBy(fighter: BattleFighter): string | null {
    const { prize } = this.people.battle.shown;
    return prize && hasPrize({ prize }, fighter) ? prize.propId : null;
  }
}
