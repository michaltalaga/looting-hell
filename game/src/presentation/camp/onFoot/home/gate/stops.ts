import { stopForClient } from "./clientStop";
import type { StopFor } from "./gateStop";

/** All that a band may have to stop for at the gate of Hell, in the order it comes to. */
export const GATE_STOPS: readonly StopFor[] = [stopForClient];
