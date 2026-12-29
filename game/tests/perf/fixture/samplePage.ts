import type { Page } from "@playwright/test";
import type { PerfScenario } from "../scenario.ts";

/** What the sample page draws and does in every frame, so the probe's counts can be checked against it. */
export const SAMPLE = {
  /** drawArrays of plain triangles. */
  plainTriangles: 3,
  /** drawArraysInstanced of a two-triangle strip. */
  instances: 50,
  trianglesPerInstance: 2,
  /** JavaScript time the page spends in each frame, at least. */
  busyMs: 3,
  /** What the page says it worked at making things ready, in two parts. */
  makingReadyMs: 40,
  /** What its one shader program defines. */
  shaderDefine: "PLAIN 1",
  /** A file the page loads besides itself. */
  payloadBytes: 20_000,
  /** One that only a thread beside it loads. */
  threadPayloadBytes: 30_000,
} as const;

const PATH = "/perf-sample/";
const PAYLOAD = `${PATH}payload.bin`;
const THREAD = `${PATH}thread.js`;
const THREAD_PAYLOAD = `${PATH}thread-payload.bin`;

const THREAD_CODE = `fetch("${THREAD_PAYLOAD}").then((response) => response.arrayBuffer()).then(() => postMessage("loaded"));`;

const HTML = `<!doctype html>
<html><body data-state="loading"><canvas width="64" height="64"></canvas><script>
const gl = document.querySelector("canvas").getContext("webgl2");
const shader = (type, source) => { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); return s; };
const program = gl.createProgram();
gl.attachShader(program, shader(gl.VERTEX_SHADER, "#version 300 es\\nvoid main() { gl_Position = vec4(float(gl_VertexID % 2), float(gl_VertexID / 2), float(gl_InstanceID) * 0.0, 1.0); }"));
gl.attachShader(program, shader(gl.FRAGMENT_SHADER, "#version 300 es\\n#define ${SAMPLE.shaderDefine}\\nprecision mediump float; out vec4 color; void main() { color = vec4(1.0); }"));
gl.linkProgram(program);
for (const part of [1, 2]) performance.measure("made ready", { start: 0, duration: ${SAMPLE.makingReadyMs / 2} });
gl.useProgram(program);
window.sampleClock = [];
const frame = () => {
  const start = performance.now();
  window.sampleClock.push(start);
  while (performance.now() - start < ${SAMPLE.busyMs}) {}
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLES, 0, ${SAMPLE.plainTriangles * 3});
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, ${SAMPLE.trianglesPerInstance + 2}, ${SAMPLE.instances});
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
const inThread = new Promise((resolve) => { new Worker("${THREAD}").onmessage = resolve; });
fetch("${PAYLOAD}").then((response) => response.arrayBuffer()).then(() => inThread).then(() => { document.body.dataset.state = "ready"; });
</script></body></html>`;

/** A bare WebGL page, served by the test itself, that draws a known amount: the probe's own test. */
export const samplePage: PerfScenario = {
  name: "sample-page",
  async open(page: Page) {
    await page.route(`**${PATH}`, (route) => route.fulfill({ contentType: "text/html", body: HTML }));
    await page.route(`**${PAYLOAD}`, (route) => route.fulfill({ contentType: "application/octet-stream", body: Buffer.alloc(SAMPLE.payloadBytes) }));
    await page.route(`**${THREAD}`, (route) => route.fulfill({ contentType: "text/javascript", body: THREAD_CODE }));
    await page.route(`**${THREAD_PAYLOAD}`, (route) => route.fulfill({ contentType: "application/octet-stream", body: Buffer.alloc(SAMPLE.threadPayloadBytes) }));
    await page.goto(PATH);
    await page.locator('body[data-state="ready"]').waitFor();
  },
};
