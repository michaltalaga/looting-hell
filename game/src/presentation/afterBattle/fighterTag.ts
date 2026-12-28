import type { FallenModel, VeteranModel } from "../../application/view/viewModel";
import { plate } from "../ui/parts/plate";
import { TagOver } from "../ui/parts/tagOver";
import type { PieceOf } from "../ui/piece";
import { line, pressable, strong } from "../ui/pieces";
import type { GrowthTold } from "./growthPlate";
import { growthPlate } from "./growthPlate";

const UNKNOWN = "?";

/** What a tag says of its fighter now. */
type Said = Pick<PieceOf<"button">, "name" | "label" | "marks" | "within">;

/** What is laid over a fighter after the battle: their name, what became of them once that is told, and what they learnt. A click on it, or on the fighter, who lights up while there is something to click for, does what is on offer just then. */
export abstract class FighterTag {
  readonly over: TagOver;
  /** What the keyboard's focus is given to it by. */
  readonly key: string;
  private readonly fighter: VeteranModel;
  private isOffered = false;
  private isPicked = false;
  private growth: GrowthTold = "not yet";

  protected constructor(fighter: VeteranModel, onClick: () => void) {
    const { fighterId } = this.fighter = fighter;
    this.key = `fighter:${fighterId}`;
    this.over = new TagOver(`fighter ${fighterId}`, () => {
      const { isPicked, isOffered } = this;
      const { name, label, marks, within } = this.said();
      const picked = isPicked ? "selected" : "";
      return {
        tag: pressable({ name: `${name} ${picked}`, key: this.key, label, marks: { fighter: fighterId, ...marks }, isSpent: !isOffered, isOn: isPicked, press: onClick }, ...within),
        thing: `${picked} ${isOffered ? "" : "unlit"}`,
      };
    });
  }

  /** Whether a click does anything now. */
  offer(isOffered: boolean): void {
    this.isOffered = isOffered;
    this.over.changed();
  }

  /** Whether the player picked them. */
  mark(isPicked: boolean): void {
    this.isPicked = isPicked;
    this.over.changed();
  }

  /** What they learnt is seen, and the way to their next level fills. */
  learn(): void {
    this.growth = "learnt";
    this.over.changed();
  }

  /** Every level they reached is told. */
  rise(): void {
    if (this.fighter.growth?.levels.length) this.growth = "risen";
    this.over.changed();
  }

  protected abstract said(): Said;

  protected get learnt(): PieceOf<"part"> | null {
    return this.fighter.growth && growthPlate(this.fighter.growth, this.growth);
  }
}

/** Over somebody who stood to the end. */
export class NameTag extends FighterTag {
  private readonly name: string;

  constructor(fighter: VeteranModel, onClick: () => void) {
    super(fighter, onClick);
    this.name = fighter.name;
  }

  protected said(): Said {
    return { name: "name-tag", label: this.name, within: [plate(line({ name: "plate-name" }, this.name), this.learnt)] };
  }
}

/** Over somebody who fell: what is clicked to learn their fate, and shows it then. */
export class FateTag extends FighterTag {
  private readonly fallen: FallenModel;
  private isAwaited = false;
  private isLookedAt = false;
  private isTold = false;

  constructor(fallen: FallenModel, onClick: () => void) {
    super(fallen, onClick);
    this.fallen = fallen;
  }

  awaitFate(): void {
    this.isAwaited = true;
    this.isLookedAt = true;
    this.over.changed();
  }

  lookAway(): void {
    this.isLookedAt = false;
    this.over.changed();
  }

  tell(): void {
    this.isAwaited = false;
    this.isTold = true;
    this.over.changed();
  }

  protected said(): Said {
    const { name, figure, fate, verdict, consequence } = this.fallen;
    const looked = this.isLookedAt ? "looked-at" : "";
    if (!this.isTold) {
      return { name: `fate-tag ${this.isAwaited ? "awaited" : ""} ${looked}`, label: `Learn the fate of ${name}, ${figure.role}`, within: [plate(line({ name: "fate-unknown", unread: true }, UNKNOWN), name)] };
    }
    return {
      name: `fate-tag fate-${fate} ${looked}`,
      label: `${name}: ${verdict}. ${consequence}`,
      marks: { fate },
      within: [plate(line({ name: "plate-name" }, name), strong({ name: "fate-stamp" }, verdict), line({ name: "fate-consequence small" }, consequence), this.learnt)],
    };
  }
}
