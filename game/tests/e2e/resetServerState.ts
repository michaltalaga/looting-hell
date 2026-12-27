import { rm } from "node:fs/promises";
import { SERVER_STATE } from "./serverState.ts";

// Run before the test server starts, so each run finds it as empty as CI does: the games of earlier runs would add up to more than a player may keep.
await rm(SERVER_STATE, { recursive: true, force: true });
