import type { Page } from "@playwright/test";

// Has a page draw with a shader of the game alone, for what is too fine to be told from a picture of a whole scene.

/** A picture given to a shader: its size, and the red, green, blue and alpha of each of its texels, from the lowest row up. */
export interface Sheet {
  readonly wide: number;
  readonly high: number;
  /** Bytes, from 0 to 255, or numbers of any size. */
  readonly holds: "bytes" | "floats";
  readonly texels: readonly number[];
}

export interface ShaderDrawing {
  /** GLSL ES 3.00 that covers the whole picture. */
  readonly fragment: string;
  /** The picture's size, in points. */
  readonly wide: number;
  readonly high: number;
  /** What the shader reads, by its uniform's name. */
  readonly sheet: Readonly<Record<string, Sheet>>;
  /** The number each uniform holds in each picture drawn. */
  readonly pictures: readonly Readonly<Record<string, number>>[];
}

const VERTEX = `#version 300 es
in vec2 corner;
void main() { gl_Position = vec4(corner, 0.0, 1.0); }`;

/** For each picture, how red every point of it is, from 0 to 255, from the lowest row up. */
export async function drawnByShader(page: Page, drawing: ShaderDrawing): Promise<readonly (readonly number[])[]> {
  return page.evaluate(({ vertex, fragment, wide, high, sheet, pictures }) => {
    const gl = new OffscreenCanvas(wide, high).getContext("webgl2")!;
    const program = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "");
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(program, "corner");
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    for (const [unit, [name, { wide: across, high: up, holds, texels }]] of Object.entries(sheet).entries()) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      if (holds === "bytes") gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, across, up, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(texels));
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, across, up, 0, gl.RGBA, gl.FLOAT, new Float32Array(texels));
      for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, filter, gl.NEAREST);
      gl.uniform1i(gl.getUniformLocation(program, name), unit);
    }
    return pictures.map((uniforms) => {
      for (const [name, value] of Object.entries(uniforms)) gl.uniform1f(gl.getUniformLocation(program, name), value);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const points = new Uint8Array(wide * high * 4);
      gl.readPixels(0, 0, wide, high, gl.RGBA, gl.UNSIGNED_BYTE, points);
      return Array.from({ length: wide * high }, (_, point) => points[point * 4]!);
    });
  }, { vertex: VERTEX, ...drawing });
}
