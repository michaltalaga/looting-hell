import type { Plugin } from "vite";

/** One of the 3D engine's own files. */
const ENGINE = /[\\/]@babylonjs[\\/]/;
/** A shader the engine loads once it needs it: whose file, and whether it is one for WebGPU. */
const LOADED_LATE = /import\(\s*"(\.[^"]*\/Shaders(WGSL)?\/[^"]+)"\s*\)/g;
/** Babylon's shaders for WebGPU. */
const FOR_WEBGPU = /[\\/]@babylonjs[\\/]core[\\/]ShadersWGSL[\\/]/;

/**
 * Has the 3D engine carry its shaders with it. Made to load each from a file of its own when a material first needs it,
 * it sent for dozens of tiny files while the models were loading, and drew nothing until they came. Its second set of
 * shaders, for WebGPU, is left out: this game draws with WebGL alone.
 */
export function engineShaders(): Plugin {
  return {
    name: "engine-shaders",
    apply: "build",
    enforce: "pre",
    load: (id) => (FOR_WEBGPU.test(id) ? "export {};" : null),
    transform: (code, id) => (ENGINE.test(id) ? { code: carryingShaders(code), map: null } : null),
  };
}

/** One of the engine's files with the shaders it would load late imported at once. */
export function carryingShaders(code: string): string {
  const carried = new Set<string>();
  const waiting = code.replace(LOADED_LATE, (_, file: string, forWebgpu: string | undefined) => {
    if (!forWebgpu) carried.add(file);
    return "Promise.resolve()";
  });
  return [...carried].map((file) => `import "${file}";\n`).join("") + waiting;
}
