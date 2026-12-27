import { Color3 } from "@babylonjs/core";
import { expect, it } from "vitest";
import { glslColour } from "../../../../src/presentation/battle/babylon/glsl";

it("writes a colour into a shader as a vector, whole numbers too", () => {
  expect(glslColour(Color3.FromHexString("#ff0080"))).toBe("vec3(1.0000, 0.0000, 0.5020)");
});
