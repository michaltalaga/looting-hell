import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";

/**
 * Warbands nobody works on for now (Michal, 2026-12-28), so no scene is played with them, which took a third of the scenes' time.
 * Take one's id out of here, and every test that asks this file plays with it again.
 */
const LEFT_OUT: readonly string[] = ["landsknechts"];

/** The warbands that scenes of the camp and of battles are played with. */
export const PLAYED_WARBANDS = LOOTING_HELL.warbandTypes.filter(({ id }) => !LEFT_OUT.includes(id));

/** One of them for each number, turn by turn, for scenes that differ in more than who is in them: they are all played, however few the warbands are. */
export const playedWarband = (number: number) => PLAYED_WARBANDS[number % PLAYED_WARBANDS.length]!;
