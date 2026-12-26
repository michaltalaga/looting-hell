/** A shader program: the `#define`s in its code, which say what it was made for. */
export type ShaderDefines = readonly string[];

const NAME = "SHADER_NAME ";
const nameOf = (shader: ShaderDefines): string => shader.filter((define) => define.startsWith(NAME)).map((define) => define.slice(NAME.length)).join(" + ") || "unnamed";

/** One line per shader made, in that order: its name, and what tells it from the others of that name. Where they are one too many, this shows which was made again, and what had changed. */
export function describeShaders(shaders: readonly ShaderDefines[]): string {
  return shaders.map((shader) => {
    const name = nameOf(shader);
    const namesakes = shaders.filter((other) => nameOf(other) === name);
    const own = shader.filter((define) => !namesakes.every((other) => other.includes(define)));
    return [name, ...own].join(" | ");
  }).join("\n");
}
