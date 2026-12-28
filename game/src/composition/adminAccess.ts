import type { AdminAccess } from "../domain/ports/adminAccess";
import { AccountAdminAccess } from "../infrastructure/account/accountAdminAccess";
import type { Fetch } from "../infrastructure/account/session";
import { onOwnComputer } from "../infrastructure/ownComputer";

/** Whoever plays on the computer that serves the game is making it. */
const WHOEVER_PLAYS: AdminAccess = { isAdmin: () => Promise.resolve(true) };

/** Who plays as an admin: an admin's account wherever it plays, and anybody on the computer that serves the game. No other code of the game decides that; what an admin is given is in `adminOptions.ts`. */
export const adminAccess = (location: Pick<Location, "hostname">, fetch: Fetch): AdminAccess => (onOwnComputer(location) ? WHOEVER_PLAYS : new AccountAdminAccess(fetch));
