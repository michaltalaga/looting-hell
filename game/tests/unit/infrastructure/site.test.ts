import { describe, expect, it, vi } from "vitest";
import { FetchedAhead } from "../../../src/infrastructure/site/fetchedAhead";
import { keptAddresses } from "../../../src/infrastructure/site/keptAddresses";

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("where the site serves files", () => {
  it("finds a file served under another name, however its path is written, and leaves others where they are", () => {
    const servedAt = keptAddresses({ "models/moves/rioter.glb": "assets/models/moves/rioter-1a.glb" });
    expect(servedAt("models/moves/rioter.glb")).toBe("assets/models/moves/rioter-1a.glb");
    expect(servedAt("models/smooth/../moves/rioter.glb")).toBe("assets/models/moves/rioter-1a.glb");
    expect(servedAt("models/gate.glb")).toBe("models/gate.glb");
  });
});

describe("a camp fetched ahead", () => {
  it("fetches everything the warband's camp needs once, a few at a time, whatever can't be had", async () => {
    const files = Array.from({ length: 9 }, (_, index) => `file ${index}`);
    const arrivals: (() => void)[] = [];
    const fetchQuietly = vi.fn((file: string) => (file === "file 0" ? Promise.reject(new Error("gone")) : new Promise<void>((resolve) => arrivals.push(resolve))));
    new FetchedAhead((warband) => (warband === "mob" ? files : []), fetchQuietly).begin("mob");
    await settle();
    expect(fetchQuietly.mock.calls.length).toBeLessThan(files.length);
    while (arrivals.length > 0) {
      arrivals.shift()?.();
      await settle();
    }
    expect(fetchQuietly.mock.calls.map(([file]) => file)).toEqual(files);
  });
});
