import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import type { ViteDevServer } from "vite";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LOCAL_ACCOUNTS, signedInFromTheStart } from "../../../admin/localAccounts.ts";

const PAGE = { "sec-fetch-dest": "document" };
const THE_GAME = "the game";
type Middleware = (request: unknown, response: unknown, next: () => void) => void;

const servers: Server[] = [];
afterEach(() => servers.splice(0).forEach((server) => server.close()));

/** The game's local server with nothing in it but the plugin; whatever that lets through gets the game. */
async function localGame() {
  const stop = vi.fn();
  let sign: Middleware = (_request, _response, next) => next();
  const server = createServer((request, response) => sign(request, response, () => response.end(THE_GAME)));
  const vite = { httpServer: server, middlewares: { use: (middleware: Middleware) => (sign = middleware) } } as unknown as ViteDevServer;
  const { configureServer } = signedInFromTheStart({ settings: {}, stop });
  if (typeof configureServer !== "function") throw new Error("The plugin has no server to configure.");
  void configureServer.call({} as never, vite);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  servers.push(server);
  const open = (path: string, headers: Record<string, string>) => fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`, { headers, redirect: "manual" });
  return { open, stop, server };
}

const signsIn = (response: Response) => response.status === 302;

describe("signed in from the start on your own computer", () => {
  it("signs a browser in as the first account when it opens a page, and brings it back to that page", async () => {
    const { open } = await localGame();

    const response = await open("/camp?game=1", PAGE);

    const address = new URL(response.headers.get("location") ?? "", "http://localhost");
    expect(signsIn(response)).toBe(true);
    expect(address.pathname).toBe("/account/sign-in/test");
    expect(address.searchParams.get("as")).toBe(LOCAL_ACCOUNTS[0]);
    expect(address.searchParams.get("to")).toBe("/camp?game=1");
  });

  it("does so once: whoever then signs out plays as a guest", async () => {
    const { open } = await localGame();
    const cookie = (await open("/", PAGE)).headers.getSetCookie().map((set) => set.split(";")[0]).join("; ");

    const again = await open("/", { ...PAGE, cookie });

    expect(cookie).not.toBe("");
    expect(await again.text()).toBe(THE_GAME);
  });

  it("leaves a browser signed in to any account as it is", async () => {
    const { open } = await localGame();

    const response = await open("/", { ...PAGE, cookie: "other=1; better-auth.session_token=abc" });

    expect(await response.text()).toBe(THE_GAME);
  });

  it("leaves the sign-in itself, and what a page loads, alone", async () => {
    const { open } = await localGame();

    for (const path of ["/account/sign-in/test?as=Player+1", "/api/auth/callback/test?code=1"]) expect(signsIn(await open(path, PAGE))).toBe(false);
    expect(signsIn(await open("/src/title.ts", { "sec-fetch-dest": "script" }))).toBe(false);
    expect(signsIn(await open("/api/games", { "sec-fetch-dest": "empty" }))).toBe(false);
  });

  it("stops the stand-in provider with the server", async () => {
    const { server, stop } = await localGame();

    await new Promise((resolve) => server.close(resolve));

    expect(stop).toHaveBeenCalledOnce();
  });
});
