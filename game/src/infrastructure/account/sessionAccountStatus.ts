import type { AccountStatus } from "../../domain/ports/accountStatus";

/** Where the site's Worker answers with the signed-in player's session, or null. */
export const SESSION_ADDRESS = "/api/auth/get-session";

type Fetch = (address: string, init: RequestInit) => Promise<Response>;

/** Asks the site's sign-in service whether this browser has a session. */
export class SessionAccountStatus implements AccountStatus {
  private readonly fetch: Fetch;

  constructor(fetch: Fetch) {
    this.fetch = fetch;
  }

  async signedIn(): Promise<boolean> {
    try {
      const response = await this.fetch(SESSION_ADDRESS, { credentials: "same-origin" });
      if (!response.ok) return false;
      const session = (await response.json()) as { user?: unknown } | null;
      return session?.user != null;
    } catch {
      return false;
    }
  }
}
