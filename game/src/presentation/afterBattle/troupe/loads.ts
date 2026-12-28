/** Something somebody carried out, which is thrown onto the pile. */
export interface Found {
  /** Who carried it; null where that isn't known. */
  readonly by: string | null;
  /** Whether that took both arms. */
  readonly inArms: boolean;
}

/** What one of the band has on them as they are lined up: something in both arms, and what is in their pockets, each by its place among all that was found. */
export interface Load {
  readonly inArms: number | null;
  readonly pockets: readonly number[];
}

/** Who has what on them, who has what the mission was done for in their arms, and what lies on the pile from the beginning, as nobody has arms for it. */
export interface Loads {
  readonly of: ReadonlyMap<string, Load>;
  readonly brings: string | null;
  readonly lying: readonly number[];
}

/** Somebody who may have things on them. */
interface Carrier {
  readonly id: string;
  readonly fell: boolean;
  readonly hasMoves: boolean;
}

/**
 * Gives everybody what they carried out. In battle one may have had a thing in both arms and another on their back, but here
 * everything large is in somebody's arms: what is one too many goes to whoever has theirs free, or is on the pile already.
 * `prize`: who had what the mission was done for, if the client is to have it.
 */
export function loadsOf(finds: readonly Found[], band: readonly Carrier[], prize: { readonly broughtBy: string | null } | null): Loads {
  const onFeet = band.filter(({ fell }) => !fell);
  const armed = onFeet.filter(({ hasMoves }) => hasMoves).map(({ id }) => id);
  const full = new Map<string, number>();
  const free = (wanted: string | null) => [wanted, ...armed].find((id) => id !== null && armed.includes(id) && !full.has(id) && id !== brings) ?? null;
  const brings = prize && (armed.find((id) => id === prize.broughtBy) ?? armed[0] ?? null);
  const pockets = Map.groupBy([...finds.entries()].filter(([, { inArms }]) => !inArms), ([, { by }]): string | null => onFeet.find(({ id }) => id === by)?.id ?? onFeet[0]?.id ?? null);
  const lying: number[] = (pockets.get(null) ?? []).map(([find]) => find);
  // Whoever had a thing in their arms keeps it, before anything is given to anybody else.
  const large = [...finds.entries()].filter(([, { inArms }]) => inArms);
  const isTheirs = ([, { by }]: readonly [number, Found]) => by !== null && by !== brings && armed.includes(by);
  for (const [find, { by }] of [...large.filter(isTheirs), ...large.filter((each) => !isTheirs(each))]) {
    const bearer = free(by);
    if (bearer) full.set(bearer, find);
    else lying.push(find);
  }
  const of = new Map(onFeet.flatMap(({ id }): readonly (readonly [string, Load])[] => {
    const load = { inArms: full.get(id) ?? null, pockets: (pockets.get(id) ?? []).map(([find]) => find) };
    return load.inArms === null && load.pockets.length === 0 ? [] : [[id, load]];
  }));
  return { of, brings, lying };
}
