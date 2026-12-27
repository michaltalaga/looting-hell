import type { AftermathScreenModel, FallenModel, Fate, VeteranModel } from "../../application/view/viewModel";
import type { Fought } from "./afterBattleView";
import { FateTag, NameTag } from "./fighterTag";
import type { FighterTag } from "./fighterTag";

/** Everybody who fought, by the tags laid over them, and whose fate has been told of the fallen. */
export class WhoFought {
  private readonly model: Pick<AftermathScreenModel, "fallen" | "standing">;
  private readonly fallen: ReadonlyMap<string, FateTag>;
  private readonly tags: ReadonlyMap<string, FighterTag>;
  private readonly told = new Set<string>();

  /** `click` is told who was clicked, on their tag or anywhere on them. */
  constructor(model: Pick<AftermathScreenModel, "fallen" | "standing">, click: (fighterId: string) => void) {
    this.model = model;
    this.fallen = new Map(model.fallen.map((fighter) => [fighter.fighterId, new FateTag(fighter, () => click(fighter.fighterId))]));
    this.tags = new Map<string, FighterTag>([...this.fallen, ...model.standing.map((fighter): [string, FighterTag] => [fighter.fighterId, new NameTag(fighter, () => click(fighter.fighterId))])]);
  }

  get size(): number {
    return this.tags.size;
  }

  /** Everybody as a view is to show them, with what the player knows of them so far. */
  get shown(): readonly Fought[] {
    const { fallen, standing } = this.model;
    const lying = fallen.map((fighter): Fought => ({ ...this.onFeet(fighter), fell: true, scar: fighter.scar, fate: this.told.has(fighter.fighterId) ? fighter.fate : null }));
    return inNoTellingOrder([...lying, ...standing.map((fighter) => this.onFeet(fighter))]);
  }

  get veterans(): readonly VeteranModel[] {
    return [...this.model.fallen, ...this.model.standing];
  }

  get fates(): ReadonlyMap<string, Fate> {
    return new Map(this.model.fallen.map(({ fighterId, fate }) => [fighterId, fate]));
  }

  /** The fallen whose fate the player has yet to learn. */
  get unknown(): readonly FallenModel[] {
    return inNoTellingOrder(this.model.fallen.map((fighter) => ({ fighter, id: fighter.fighterId }))).map(({ fighter }) => fighter).filter(({ fighterId }) => !this.told.has(fighterId));
  }

  tagOf(fighterId: string): FighterTag | null {
    return this.tags.get(fighterId) ?? null;
  }

  /** The tag of one who fell. */
  fateTagOf(fighterId: string): FateTag | null {
    return this.fallen.get(fighterId) ?? null;
  }

  /** Puts somebody's fate into words, and says what it is; null for one who has none to tell. */
  tell(fighterId: string): Fate | null {
    const tag = this.fateTagOf(fighterId);
    if (!tag) return null;
    this.told.add(fighterId);
    tag.tell();
    return this.fates.get(fighterId) ?? null;
  }

  /** Whom a click does something with: nobody, whoever's fate is yet to be told, or everybody. */
  offer(whom: "nobody" | "unknown" | "everybody"): void {
    for (const [id, tag] of this.tags) tag.offer(whom === "everybody" || (whom === "unknown" && this.fallen.has(id) && !this.told.has(id)));
  }

  /** Shows who is picked, or that nobody is. */
  mark(picked: string | null): void {
    for (const [id, tag] of this.tags) tag.mark(id === picked);
  }

  /** Nobody's fate is looked at any more. */
  lookAway(): void {
    for (const tag of this.fallen.values()) tag.lookAway();
  }

  /** What everybody learnt is seen, and every level they reached told. */
  tellWhatTheyLearnt(): void {
    for (const tag of this.tags.values()) {
      tag.learn();
      tag.rise();
    }
  }

  /** Somebody as they came through the battle on their feet. */
  private onFeet({ fighterId, recruitId, lastingInjuries, figure }: VeteranModel): Fought {
    const { element: tag, covering } = this.tags.get(fighterId) as FighterTag;
    return { id: fighterId, recruitId, lastingInjuries, scar: null, figure, fell: false, fate: null, tag, covering };
  }
}

/** The model lists the gravest fates first, which would give them away. */
function inNoTellingOrder<T extends { readonly id: string }>(fighters: readonly T[]): readonly T[] {
  return fighters.toSorted((a, b) => a.id.localeCompare(b.id, "en", { numeric: true }));
}
