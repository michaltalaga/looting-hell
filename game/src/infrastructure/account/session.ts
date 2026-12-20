// The signed-in player as the site's sign-in service (Better Auth, in the Worker) tells this browser.

/** Where the site's Worker answers with the signed-in player's session, or null. */
export const SESSION_ADDRESS = "/api/auth/get-session";

/** Better Auth's role for an account that runs the site; worker/auth/accounts.ts names it the same. */
export const ADMIN_ROLE = "admin";

export type Fetch = (address: string, init: RequestInit) => Promise<Response>;

/** The part of the session's user the game reads. */
export interface SessionUser {
  /** Better Auth's roles, comma-separated, such as "admin". */
  readonly role?: string | null;
}

/** The signed-in player, or null when nobody is signed in or the service can't be asked. */
export async function readSessionUser(fetch: Fetch): Promise<SessionUser | null> {
  try {
    const response = await fetch(SESSION_ADDRESS, { credentials: "same-origin" });
    if (!response.ok) return null;
    const session = (await response.json()) as { user?: SessionUser | null } | null;
    return session?.user ?? null;
  } catch {
    return null;
  }
}

/** Whether the user has the admin role. */
export function hasAdminRole(user: SessionUser | null): boolean {
  return user?.role?.split(",").includes(ADMIN_ROLE) ?? false;
}
