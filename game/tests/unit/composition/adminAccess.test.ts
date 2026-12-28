import { describe, expect, it } from "vitest";
import { adminAccess } from "../../../src/composition/adminAccess";
import { adminOptions } from "../../../src/composition/adminOptions";

const LIVE = { hostname: "lootinghell.com" };
const signedInAs = (role: string | null) => () => Promise.resolve(new Response(JSON.stringify({ user: { role } })));
const nobody = () => Promise.resolve(new Response("null"));

describe("who plays as an admin", () => {
  it("is an admin's account on the live site, and nobody else there", async () => {
    const answers = [signedInAs("admin"), signedInAs("user"), signedInAs(null), nobody].map((fetch) => adminAccess(LIVE, fetch).isAdmin());
    expect(await Promise.all(answers)).toEqual([true, false, false, false]);
  });

  it("is anybody on the computer that serves the game, with no question asked", async () => {
    const unasked = () => Promise.reject(new Error("asked"));
    expect(await adminAccess({ hostname: "localhost" }, unasked).isAdmin()).toBe(true);
  });
});

describe("what an admin is given", () => {
  it("has something of everything there is, of which a player has nothing", () => {
    const offered = (isAdmin: boolean) => Object.entries(adminOptions(isAdmin)).filter(([, given]) => (Array.isArray(given) ? given.length > 0 : given)).map(([option]) => option);
    expect(offered(true)).toEqual(Object.keys(adminOptions(true)));
    // Every band has to start somehow.
    expect(offered(false)).toEqual(["starts"]);
    expect(adminOptions(false).starts).toHaveLength(1);
  });
});
