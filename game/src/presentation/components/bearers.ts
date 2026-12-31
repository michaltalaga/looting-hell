/** Components by name, each once or several of a kind, as a scene says of whoever and whatever is in it. `Kinds` says for each name what is said of it. */
export type ComponentsOf<Kinds> = { readonly [Name in keyof Kinds]?: Kinds[Name] | readonly Kinds[Name][] };

/** Somebody or something in a scene, with the components they have. */
export interface BearerOf<Kinds> {
  readonly id: string;
  readonly components: ComponentsOf<Kinds>;
}

/** A component as a system finds it: who has it, and what is said of it. */
export interface Borne<Kinds, Bearer, Name extends keyof Kinds> {
  readonly bearer: Bearer;
  readonly says: Kinds[Name];
}

/** Whoever and whatever has a component among these. */
export function having<Kinds, Bearer extends BearerOf<Kinds>, Name extends keyof Kinds>(name: Name, among: readonly Bearer[]): readonly Borne<Kinds, Bearer, Name>[] {
  return among.flatMap((bearer) => listed<Kinds[Name]>(bearer.components[name]).map((says) => ({ bearer, says })));
}

/**
 * Who and what has components in a scene at this moment, the camp or a battle. Systems ask only this, so none of them knows
 * what kind of thing it finds, and what one of them finds out it gives as a component too, for whoever looks for that.
 */
export class Bearers<Kinds, Bearer extends BearerOf<Kinds>> {
  private settled: readonly Bearer[] = [];
  private readonly forNow = new Set<Bearer>();
  /** What systems have given, by whom it was given to. */
  private readonly given = new Map<string, { readonly [Name in keyof Kinds]?: Kinds[Name] }>();

  /** These belong to the scene as it is from now on. Whatever a system gave to somebody who is gone goes with them. */
  settle(bearers: readonly Bearer[]): void {
    this.settled = bearers;
    if (this.given.size === 0) return;
    const there = new Set(this.all.map(({ id }) => id));
    for (const id of this.given.keys()) if (!there.has(id)) this.given.delete(id);
  }

  /** Has somebody or something bear components for as long as what goes on lasts, such as those who carry a stretcher. Returns what ends it. */
  give(bearer: Bearer): () => void {
    this.forNow.add(bearer);
    return () => {
      this.forNow.delete(bearer);
    };
  }

  /** What a system says of somebody who is in the scene from now on, in place of what it said before; null takes it back. */
  put<Name extends keyof Kinds>(id: string, name: Name, says: Kinds[Name] | null): void {
    const { [name]: _before, ...others } = this.given.get(id) ?? {};
    if (says === null && Object.keys(others).length === 0) this.given.delete(id);
    else this.given.set(id, { ...others, ...(says !== null && { [name]: says }) } as { readonly [Each in keyof Kinds]?: Kinds[Each] });
  }

  /** What a system has said of somebody, if it has. */
  givenTo<Name extends keyof Kinds>(id: string, name: Name): Kinds[Name] | null {
    return this.given.get(id)?.[name] ?? null;
  }

  /** Whoever and whatever has this component now, by itself or from a system. */
  bearing<Name extends keyof Kinds>(name: Name): readonly Borne<Kinds, Bearer, Name>[] {
    const { all } = this;
    const fromSystems = this.given.size === 0 ? [] : all.flatMap((bearer) => {
      const says = this.givenTo(bearer.id, name);
      return says === null ? [] : [{ bearer, says }];
    });
    return [...having<Kinds, Bearer, Name>(name, all), ...fromSystems];
  }

  private get all(): readonly Bearer[] {
    return [...this.settled, ...this.forNow];
  }
}

const isList = <Item>(said: Item | readonly Item[]): said is readonly Item[] => Array.isArray(said);
const listed = <Item>(said: Item | readonly Item[] | undefined): readonly Item[] => (said === undefined ? [] : isList(said) ? said : [said]);
