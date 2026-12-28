import type { AdminAccess } from "../../domain/ports/adminAccess";
import type { Fetch } from "./session";
import { hasAdminRole, readSessionUser } from "./session";

/** Whoever is signed in to an admin's account: the site's sign-in service says who that is and with which role. */
export class AccountAdminAccess implements AdminAccess {
  private readonly fetch: Fetch;

  constructor(fetch: Fetch) {
    this.fetch = fetch;
  }

  async isAdmin(): Promise<boolean> {
    return hasAdminRole(await readSessionUser(this.fetch));
  }
}
