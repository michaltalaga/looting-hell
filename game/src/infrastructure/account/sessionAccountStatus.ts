import type { AccountStatus } from "../../domain/ports/accountStatus";
import type { Fetch } from "./session";
import { readSessionUser } from "./session";

/** Asks the site's sign-in service whether this browser has a session. */
export class SessionAccountStatus implements AccountStatus {
  private readonly fetch: Fetch;

  constructor(fetch: Fetch) {
    this.fetch = fetch;
  }

  async signedIn(): Promise<boolean> {
    return (await readSessionUser(this.fetch)) !== null;
  }
}
