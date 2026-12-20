import type { DebugAccess } from "../../domain/ports/debugAccess";
import type { Fetch } from "./session";
import { hasAdminRole, readSessionUser } from "./session";

/** Debug mode for an admin account only: the site's sign-in service says who is signed in and with which role. */
export class AdminDebugAccess implements DebugAccess {
  private readonly fetch: Fetch;

  constructor(fetch: Fetch) {
    this.fetch = fetch;
  }

  async allowed(): Promise<boolean> {
    return hasAdminRole(await readSessionUser(this.fetch));
  }
}
