import type { TacticalBattle } from "../../../application/battle/tactics/tacticalBattle";
import type { BattleFighter } from "../../../domain/battle/battleState";
import { carriedBy, inBothHands } from "../../../domain/battle/plunder";
import type { Find } from "../../../domain/battle/plunder";
import { hasPrize } from "../../../domain/battle/prize";
import type { PartDefinition } from "../../../domain/model/look";
import type { BoardLook } from "../boardLook";
import type { FighterFigure } from "../fighterFigure";
import { bearing, hugging, wearingPack } from "../fighterFigure";

/** The battle whose people are drawn, the parts that say how things are held, and the prop that small finds are carried in. */
export interface PeopleOfBattle {
  readonly battle: Pick<TacticalBattle, "state" | "shown" | "kindOf">;
  readonly parts: readonly PartDefinition[];
  readonly pack?: string;
}

/** What a fighter carries for all to see: a pack with something in it, and by its prop what is on its back and in both arms; null for nothing. */
interface Laden {
  readonly hasPack: boolean;
  readonly onBack: string | null;
  readonly inArms: string | null;
}
const EMPTY_HANDED: Laden = { hasPack: false, onBack: null, inArms: null };

/** What goes into a pack, as it leaves the hands free. */
const isSmall = ({ bulk }: Pick<Find, "bulk">): boolean => bulk !== "hands";

/** What everybody in a battle is drawn as in one look: their figure, with their lasting injuries and what they carry. Each is worked out once. */
export class BattleFigures {
  private readonly people: PeopleOfBattle;
  private readonly look: BoardLook;
  private readonly known = new Map<string, FighterFigure | null>();

  constructor(people: PeopleOfBattle, look: BoardLook) {
    this.people = people;
    this.look = look;
  }

  /** Every figure that may come into sight, enemies' too, and one of the band with each thing they may be seen to carry. */
  get all(): readonly FighterFigure[] {
    const { fighters, prize, plunder } = this.people.battle.state.battle;
    const bearer = prize && fighters.find(({ sideId }) => sideId === prize.sideId);
    const carrier = fighters.find((fighter) => this.mayFillArms(fighter));
    const finder = plunder?.finds.some(isSmall) && fighters.find(({ sideId }) => sideId === plunder.sideId);
    const laden = [
      bearer ? this.of(bearer, { ...EMPTY_HANDED, onBack: prize.propId }) : null,
      finder ? this.of(finder, { ...EMPTY_HANDED, hasPack: true }) : null,
      ...(carrier ? this.largeThings.map((inArms) => this.of(carrier, { ...EMPTY_HANDED, inArms })) : []),
    ];
    return [...new Set([...fighters.map((fighter) => this.of(fighter)), ...laden].flatMap((figure) => figure ?? []))];
  }

  /** What a fighter is drawn as, with what it carries. */
  of(fighter: BattleFighter, laden = this.ladenWith(fighter)): FighterFigure | null {
    const key = [fighter.sideId, fighter.recruitId, ...(fighter.lastingInjuries ?? []), laden.hasPack, laden.onBack, laden.inArms].join("/");
    if (!this.known.has(key)) this.known.set(key, this.dress(fighter, laden));
    return this.known.get(key) ?? null;
  }

  /** The address of a fighter's portrait; null where the look has none. */
  portraitOf(fighter: BattleFighter): string | null {
    const figure = this.of(fighter);
    return (figure && this.look.portraitOf?.(figure)) ?? null;
  }

  private dress(fighter: BattleFighter, { hasPack, onBack, inArms }: Laden): FighterFigure | null {
    const { battle, parts, pack = null } = this.people;
    const warbandTypeId = battle.shown.sides.find((side) => side.id === fighter.sideId)?.warbandTypeId ?? "";
    const fitOf = (partId: string) => parts.find((part) => part.id === partId)?.fit ?? null;
    const kind = battle.kindOf(fighter);
    const figure = this.look.figureOf({ fighter, warbandTypeId, figure: kind?.figure ?? null, look: kind?.look ?? null, fitOf });
    if (!figure) return null;
    // Only who may need them is lent more moves, as each body then takes longer to make ready.
    const { armsFullMoves, ...plain } = figure;
    const own = armsFullMoves && this.mayFillArms(fighter) ? figure : plain;
    const [worn, burden, large] = [hasPack ? pack : null, onBack, inArms].map((propId) => (propId === null ? null : this.look.propModel?.(propId)));
    const packed = worn ? wearingPack(own, worn) : own;
    const bears = burden ? bearing(packed, burden) : packed;
    return large ? hugging(bears, large) : bears;
  }

  /** What there is in this battle to be carried in both arms, by its props. */
  private get largeThings(): readonly string[] {
    return [...new Set((this.people.battle.state.battle.plunder?.finds ?? []).filter(({ bulk }) => bulk === "hands").map(({ propId }) => propId))];
  }

  private mayFillArms({ sideId }: BattleFighter): boolean {
    return sideId === this.people.battle.state.battle.plunder?.sideId && this.largeThings.length > 0;
  }

  private ladenWith(fighter: BattleFighter): Laden {
    const { shown } = this.people.battle;
    return { hasPack: carriedBy(shown, fighter).some(isSmall), onBack: shown.prize && hasPrize({ prize: shown.prize }, fighter) ? shown.prize.propId : null, inArms: inBothHands(shown, fighter)?.propId ?? null };
  }
}
