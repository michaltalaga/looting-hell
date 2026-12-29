import { describe, expect, it } from "vitest";
import { bytesOf, loadedByThreads, type AskedFile } from "../../perf/loadedFiles.ts";

const asked = (address: string, bytes: number, downloaded: boolean, at = 0): AskedFile => ({ address, bytes, downloaded, at });

describe("bytesOf", () => {
  it("counts a file once that the page downloaded and its threads took from the cache", () => {
    expect(bytesOf([asked("engine.js", 700, true), asked("engine.js", 700, false), asked("engine.js", 700, false), asked("page.html", 5, true)])).toBe(705);
  });

  it("counts a file that an earlier page left in the cache, as this one needs it too", () => {
    expect(bytesOf([asked("engine.js", 700, false)])).toBe(700);
  });

  it("counts a file as often as it was downloaded", () => {
    expect(bytesOf([asked("hag.glb", 90, true), asked("hag.glb", 90, false), asked("hag.glb", 90, true)])).toBe(180);
  });
});

describe("loadedByThreads", () => {
  it("counts what a thread downloaded since, and nothing it did for the screen before, however late", () => {
    const [before, since, late] = [asked("porter.glb", 90, true, 10), asked("imp.glb", 160, true, 30), asked("porter.glb", 90, false, 40)];
    expect(loadedByThreads([before, since, late], 20)).toEqual([since]);
    expect(loadedByThreads([before, since, late], 0)).toEqual([before, since, late]);
  });
});
