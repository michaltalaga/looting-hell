import { describe, expect, it } from "vitest";
import { describeShaders } from "../../perf/shaders.ts";

describe("telling which shaders a page made", () => {
  it("names each, with only what tells it from others of that name", () => {
    const lines = describeShaders([
      ["SHADER_NAME ground", "FOG"],
      ["SHADER_NAME fighter", "FOG", "LIGHTS 8"],
      ["SHADER_NAME fighter", "FOG", "LIGHTS 9", "SHADOWS"],
    ]).split("\n");
    expect(lines[0]).toMatch(/ground$/);
    expect(lines[1]).toMatch(/fighter.*LIGHTS 8$/);
    expect(lines[2]).toMatch(/fighter.*LIGHTS 9.*SHADOWS$/);
  });

  it("shows one made again unchanged as two lines alike", () => {
    const [first, second] = describeShaders([["SHADER_NAME smoke", "FOG"], ["SHADER_NAME smoke", "FOG"]]).split("\n");
    expect(second).toBe(first);
  });
});
