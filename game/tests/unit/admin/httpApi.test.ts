import { describe, expect, it } from "vitest";
import { HttpApi, sending } from "../../../admin/editor/infrastructure/httpApi.ts";

describe("asking the editor's local server", () => {
  const answering = (response: Response) => {
    const asked: string[] = [];
    const api = new HttpApi("/api/things", (url, init) => {
      asked.push(`${init?.method ?? "GET"} ${url} ${typeof init?.body === "string" ? init.body : ""}`.trim());
      return Promise.resolve(response);
    });
    return { api, asked };
  };

  it("names a thing's address so that no name in it can lead elsewhere", () => {
    const { api } = answering(Response.json(null));
    expect(api.url()).toBe("/api/things");
    expect(api.url("statues", "a/b?c")).toBe("/api/things/statues/a%2Fb%3Fc");
  });

  it("sends JSON and gives what was answered, or one text out of it", async () => {
    const { api, asked } = answering(Response.json({ job: "7" }));
    expect(await api.askFor("job", api.url("a"), sending("POST", { from: 1 }))).toBe("7");
    expect(asked).toEqual([`POST /api/things/a {"from":1}`]);
    await expect(answering(Response.json({ job: 7 })).api.askFor("job", "/")).rejects.toThrow();
  });

  it("fails with the server's own reason, or its number where it gave none", async () => {
    await expect(answering(Response.json({ error: "too big" }, { status: 413 })).api.ask("/")).rejects.toThrow("too big");
    await expect(answering(new Response("<html>", { status: 502 })).api.ask("/")).rejects.toThrow("502");
  });

  it("tells nothing there from a server that is in trouble", async () => {
    expect(await answering(Response.json({ error: "none" }, { status: 404 })).api.askIfThere("/")).toBeNull();
    await expect(answering(new Response(null, { status: 503 })).api.askIfThere("/")).rejects.toThrow();
  });
});
