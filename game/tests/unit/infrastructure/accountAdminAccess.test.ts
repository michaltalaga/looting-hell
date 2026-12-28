import { describe, expect, it } from "vitest";
import { AccountAdminAccess } from "../../../src/infrastructure/account/accountAdminAccess";
import { SESSION_ADDRESS } from "../../../src/infrastructure/account/session";

const answering = (status: number, body: unknown) => (address: string) => {
  expect(address).toBe(SESSION_ADDRESS);
  return Promise.resolve(new Response(JSON.stringify(body), { status }));
};
const withRole = (role: string | null) => answering(200, { user: { id: "u1", role }, session: {} });

describe("an admin's account", () => {
  it("is one with the admin role, whatever other roles it has", async () => {
    expect(await new AccountAdminAccess(withRole("admin")).isAdmin()).toBe(true);
    expect(await new AccountAdminAccess(withRole("user,admin")).isAdmin()).toBe(true);
  });

  it("isn't any other account, a guest or an account with no role", async () => {
    expect(await new AccountAdminAccess(withRole("user")).isAdmin()).toBe(false);
    expect(await new AccountAdminAccess(withRole("administrator")).isAdmin()).toBe(false);
    expect(await new AccountAdminAccess(withRole(null)).isAdmin()).toBe(false);
    expect(await new AccountAdminAccess(answering(200, { user: { id: "u1" } })).isAdmin()).toBe(false);
    expect(await new AccountAdminAccess(answering(200, null)).isAdmin()).toBe(false);
  });

  it("isn't one that the sign-in service refuses to tell of, or can't", async () => {
    expect(await new AccountAdminAccess(answering(503, { user: { role: "admin" } })).isAdmin()).toBe(false);
    expect(await new AccountAdminAccess(() => Promise.reject(new TypeError("offline"))).isAdmin()).toBe(false);
  });
});
