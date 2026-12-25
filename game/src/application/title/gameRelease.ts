/** Which release of the game the player has. */
export interface GameRelease {
  /** Its number, such as v0.1.9; null when it isn't known. */
  readonly version: string | null;
  /** When its last change was made, as an ISO date and time. */
  readonly changedAt: string;
}

const DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** The release as the player reads it: its number and its day, by the player's own clock. */
export function releaseLabel({ version, changedAt }: GameRelease): string {
  const day = DAY.format(new Date(changedAt));
  return version === null ? day : `${version} · ${day}`;
}
