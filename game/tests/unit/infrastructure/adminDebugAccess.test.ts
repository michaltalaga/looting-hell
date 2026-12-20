import { describe, expect, it } from "vitest";
import { AdminDebugAccess } from "../../../src/infrastructure/account/adminDebugAccess";
import { SESSION_ADDRESS } from "../../../src/infrastructure/account/session";

const answering = (status: number, body: unknown) => (address: string) => {
  expect(address).toBe(SESSION_ADDRESS);
  return Promise.resolve(new Response(JSON.stringify(body), { status }));
};
const withRole = (role: string | null) => answering(200, { user: { id: "u1", role }, session: {} });

describe("admin debug access", () => {
  it("lets an admin account debug, whatever other roles it has", async () => {
    expect(await new AdminDebugAccess(withRole("admin")).allowed()).toBe(true);
    expect(await new AdminDebugAccess(withRole("user,admin")).allowed()).toBe(true);
  });

  it("refuses any other account, a guest and an account with no role", async () => {
    expect(await new AdminDebugAccess(withRole("user")).allowed()).toBe(false);
    expect(await new AdminDebugAccess(withRole("administrator")).allowed()).toBe(false);
    expect(await new AdminDebugAccess(withRole(null)).allowed()).toBe(false);
    expect(await new AdminDebugAccess(answering(200, { user: { id: "u1" } })).allowed()).toBe(false);
    expect(await new AdminDebugAccess(answering(200, null)).allowed()).toBe(false);
  });

  it("refuses when the sign-in service refuses or can't be reached", async () => {
    expect(await new AdminDebugAccess(answering(503, { user: { role: "admin" } })).allowed()).toBe(false);
    expect(await new AdminDebugAccess(() => Promise.reject(new TypeError("offline"))).allowed()).toBe(false);
  });
});
