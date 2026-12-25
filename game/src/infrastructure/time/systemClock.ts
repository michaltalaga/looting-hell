import type { Clock } from "../../domain/ports/clock";

/** The machine's own clock. */
export const SYSTEM_CLOCK: Clock = { now: () => Date.now() };
