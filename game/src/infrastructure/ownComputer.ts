/** The name a browser gives the computer it runs on. The browser tests open the game by its number instead, and so see it as any player does. */
const OWN_COMPUTER = "localhost";

/**
 * Whether the game is played on the computer that serves it, as `npm start` does: whoever plays it there is making it,
 * and gets what only a maker needs, such as debug mode, fighters' statuses and the way back to earlier moments.
 */
export function onOwnComputer({ hostname }: Pick<Location, "hostname">): boolean {
  return hostname === OWN_COMPUTER;
}
