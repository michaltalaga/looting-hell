import { describe, expect, it } from "vitest";
import { createFetchCloudflareApi, type Fetch } from "../../../infra/gitDeploy/cloudflareApi.ts";

const BASE = "https://api.test/v4";

interface SentRequest {
  readonly url: string;
  readonly init: RequestInit;
}

function fakeFetch(envelope: unknown): { fetch: Fetch; sent: SentRequest[] } {
  const sent: SentRequest[] = [];
  const fetch: Fetch = async (url, init) => {
    sent.push({ url, init });
    return new Response(JSON.stringify(envelope));
  };
  return { fetch, sent };
}

describe("fetch Cloudflare API", () => {
  it("sends JSON with the token and returns the result", async () => {
    const { fetch, sent } = fakeFetch({ success: true, errors: [], result: { id: "x" } });
    const api = createFetchCloudflareApi(fetch, "secret", BASE);

    const result = await api.json("PUT", "/things", { name: "a" });

    expect(result).toEqual({ id: "x" });
    expect(sent[0]?.url).toBe(`${BASE}/things`);
    expect(sent[0]?.init.method).toBe("PUT");
    expect(sent[0]?.init.headers).toEqual({ Authorization: "Bearer secret", "Content-Type": "application/json" });
    expect(sent[0]?.init.body).toBe('{"name":"a"}');
  });

  it("sends no body when there is none", async () => {
    const { fetch, sent } = fakeFetch({ success: true, errors: [], result: [] });

    await createFetchCloudflareApi(fetch, "secret", BASE).json("GET", "/things");

    expect(sent[0]?.init.body).toBeUndefined();
  });

  it("sends a form as it is, leaving its content type to fetch", async () => {
    const { fetch, sent } = fakeFetch({ success: true, errors: [], result: { tag: "t" } });
    const form = new FormData();

    const result = await createFetchCloudflareApi(fetch, "secret", BASE).form("PUT", "/scripts/a", form);

    expect(result).toEqual({ tag: "t" });
    expect(sent[0]?.init.body).toBe(form);
    expect(sent[0]?.init.headers).toEqual({ Authorization: "Bearer secret" });
  });

  it("throws with Cloudflare's reasons when the call fails", async () => {
    const errors = [
      { code: 10000, message: "Authentication error" },
      { code: 7003, message: "No route" },
    ];
    const { fetch } = fakeFetch({ success: false, errors, result: null });

    await expect(createFetchCloudflareApi(fetch, "secret", BASE).json("GET", "/things")).rejects.toThrow(
      "GET /things failed: 10000 Authentication error; 7003 No route",
    );
  });

  it("calls the real Cloudflare API by default", async () => {
    const { fetch, sent } = fakeFetch({ success: true, errors: [], result: null });

    await createFetchCloudflareApi(fetch, "secret").json("GET", "/accounts");

    expect(sent[0]?.url).toBe("https://api.cloudflare.com/client/v4/accounts");
  });
});
