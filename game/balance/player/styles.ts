/** How somebody plays: as sensibly as anybody, but some dare more than others. */
export interface Style {
  readonly id: string;
  readonly name: string;
  /** How many times what a fall costs on average it counts for, as they choose who goes where. */
  readonly risk: number;
  /** How many missions' pay they keep in the coffer, whatever there is to buy. */
  readonly reserve: number;
  /** For how many missions somebody new has to be worth their price. */
  readonly patience: number;
  /** How many new fighters' gold they keep on top before they put any into buildings. */
  readonly cushion: number;
}

/** The player whose campaigns are held against what the game is to be like. */
export const USUAL: Style = { id: "usual", name: "Usual", risk: 1, reserve: 1, patience: 12, cushion: 1 };

/** Everybody the simulator knows how to play as: what comes of a campaign lies somewhere between these. */
export const STYLES: readonly Style[] = [
  { id: "careful", name: "Careful", risk: 2, reserve: 2, patience: 8, cushion: 2 },
  USUAL,
  { id: "bold", name: "Bold", risk: 0.5, reserve: 0.5, patience: 16, cushion: 0 },
];

export function styleOf(styleId: string): Style {
  const style = STYLES.find(({ id }) => id === styleId);
  if (!style) throw new Error(`Nobody plays in the style "${styleId}": there are ${STYLES.map(({ id }) => id).join(", ")}`);
  return style;
}
