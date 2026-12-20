import { describe, expect, it } from "vitest";
import { SESSION_ADDRESS } from "../../../src/infrastructure/account/session";
import { SessionAccountStatus } from "../../../src/infrastructure/account/sessionAccountStatus";

const answering = (status: number, body: unknown) => (address: string) => {
  expect(address).toBe(SESSION_ADDRESS);
  return Promise.resolve(new Response(JSON.stringify(body), { status }));
};

describe("session account status", () => {
  it("says signed in when the site answers with a session's user", async () => {
    expect(await new SessionAccountStatus(answering(200, { user: { id: "u1" }, session: {} })).signedIn()).toBe(true);
  });

  it("says signed out when the site answers with no session", async () => {
    expect(await new SessionAccountStatus(answering(200, null)).signedIn()).toBe(false);
  });

  it("counts a refusal, an unreachable site or an answer that isn't JSON as signed out", async () => {
    expect(await new SessionAccountStatus(answering(503, { user: { id: "u1" } })).signedIn()).toBe(false);
    expect(await new SessionAccountStatus(() => Promise.reject(new TypeError("offline"))).signedIn()).toBe(false);
    expect(await new SessionAccountStatus(() => Promise.resolve(new Response("<html>", { status: 200 }))).signedIn()).toBe(false);
  });
});
