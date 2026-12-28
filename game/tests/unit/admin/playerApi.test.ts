import { afterEach, describe, expect, it } from "vitest";
import { BALANCE_PLAYER_API } from "../../../admin/balance/api.ts";
import { playerApi } from "../../../admin/balance/server/playerApi.ts";
import { HttpApi } from "../../../admin/editor/infrastructure/httpApi.ts";
import { localServer } from "./localServer.ts";

let stop = () => {};
afterEach(() => stop());

/** What the page asks, of a server that puts the program together like this. */
async function asking(inOneFile: () => Promise<string>): Promise<() => Promise<string>> {
  const server = await localServer([playerApi(inOneFile)]);
  stop = server.stop;
  const api = new HttpApi(BALANCE_PLAYER_API, (url, init) => fetch(`${server.origin}${url}`, init));
  return () => api.askFor("program", api.url());
}

describe("the server of what plays campaigns", () => {
  it("puts the program together anew each time it is asked, as the content may have changed", async () => {
    let made = 0;
    const ask = await asking(async () => `play(${made += 1})`);
    expect([await ask(), await ask()]).toEqual(["play(1)", "play(2)"]);
  });

  it("says why there is none, and goes on", async () => {
    let isBroken = true;
    const ask = await asking(async () => {
      if (isBroken) throw new Error("a comma is missing");
      return "play()";
    });
    await expect(ask()).rejects.toThrow("comma");
    isBroken = false;
    expect(await ask()).toBe("play()");
  });
});
