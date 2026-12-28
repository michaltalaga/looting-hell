import type { FighterShown } from "../../../application/view/battle/battlePicture";
import type { PartDefinition } from "../../../domain/model/look";
import type { BoardLook } from "../boardLook";
import type { FighterFigure } from "../fighterFigure";
import { bearing, hugging, wearingPack } from "../fighterFigure";

/** What everybody in a battle is drawn as in one look: their figure, with their lasting injuries and what they carry. Each is worked out once. */
export class BattleFigures {
  private readonly parts: readonly PartDefinition[];
  private readonly look: BoardLook;
  private readonly known = new Map<string, FighterFigure | null>();

  /** `parts` say how things are held. */
  constructor(parts: readonly PartDefinition[], look: BoardLook) {
    this.parts = parts;
    this.look = look;
  }

  /** The figures of all these, each once. */
  all(fighters: readonly FighterShown[]): readonly FighterFigure[] {
    return [...new Set(fighters.flatMap((fighter) => this.of(fighter) ?? []))];
  }

  /** What a fighter is drawn as, with what it carries. */
  of(fighter: FighterShown): FighterFigure | null {
    const { guise, load, mayFillArms } = fighter;
    const key = [guise.warbandTypeId, guise.recruitId, guise.figure, ...guise.lastingInjuries, load.pack, load.onBack, load.inArms, mayFillArms].join("/");
    if (!this.known.has(key)) this.known.set(key, this.dress(fighter));
    return this.known.get(key) ?? null;
  }

  /** The address of a fighter's portrait; null where the look has none. */
  portraitOf(fighter: FighterShown): string | null {
    const figure = this.of(fighter);
    return (figure && this.look.portraitOf?.(figure)) ?? null;
  }

  private dress({ guise, load, mayFillArms }: FighterShown): FighterFigure | null {
    const fitOf = (partId: string) => this.parts.find((part) => part.id === partId)?.fit ?? null;
    const figure = this.look.figureOf({ ...guise, fitOf });
    if (!figure) return null;
    // Only who may need them is lent more moves, as each body then takes longer to make ready.
    const { armsFullMoves, ...plain } = figure;
    const own = armsFullMoves && mayFillArms ? figure : plain;
    const [worn, burden, large] = [load.pack, load.onBack, load.inArms].map((propId) => (propId === null ? null : this.look.propModel?.(propId)));
    const packed = worn ? wearingPack(own, worn) : own;
    const bears = burden ? bearing(packed, burden) : packed;
    return large ? hugging(bears, large) : bears;
  }
}
