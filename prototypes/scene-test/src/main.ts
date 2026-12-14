// Entry point: picks WebGPU (or WebGL 2 as a fallback), builds the scene and runs the loop.
// Add ?engine=webgl or ?engine=webgpu to the URL to force a renderer.

import {
  AbstractEngine,
  ArcRotateCamera,
  Engine,
  PointerEventTypes,
  Scene,
  SceneInstrumentation,
  Tools,
  Vector3,
  WebGPUEngine,
} from "@babylonjs/core";
import { registerBuiltInLoaders } from "@babylonjs/loaders/dynamic";
import { Atmosphere } from "./atmosphere";
import { loadBakedBody } from "./crowd/bakedBody";
import { CapsuleBody } from "./crowd/capsuleBody";
import type { CasterHooks } from "./crowd/casterHooks";
import { CrowdRenderer } from "./crowd/crowdRenderer";
import { createCrowdMaterials } from "./crowd/teamLook";
import { registerBlendedVatShaders } from "./crowd/vatShaders";
import type { FighterRenderer } from "./fighterView";
import { Fighters } from "./fighters";
import { FIGHTER_COUNTS, Hud } from "./hud";
import { Quality } from "./quality";
import { buildStreet } from "./street";
import { createMaterials } from "./textures";

const loadingEl = document.getElementById("loading")!;
const setLoading = (msg: string) => {
  loadingEl.textContent = msg;
};

async function createEngine(canvas: HTMLCanvasElement): Promise<{ engine: AbstractEngine; kind: "WebGPU" | "WebGL" }> {
  const want = new URLSearchParams(location.search).get("engine");
  if (want !== "webgl") {
    try {
      if (await WebGPUEngine.IsSupportedAsync) {
        const engine = new WebGPUEngine(canvas, {
          antialias: false,
          powerPreference: "high-performance",
          adaptToDeviceRatio: false,
        });
        await engine.initAsync();
        return { engine, kind: "WebGPU" };
      }
    } catch (err) {
      console.warn("[engine] WebGPU unavailable, falling back to WebGL", err);
    }
  }
  const engine = new Engine(canvas, false, { powerPreference: "high-performance", stencil: true }, false);
  return { engine, kind: "WebGL" };
}

/** Where the build step (scripts/bake-fighter.mjs) puts the fighter model and its baked animation. */
const BAKED_URL = "baked/";
const NO_ANIMATION_NOTICE = "Fighter animations could not be loaded; showing placeholder capsules.";

/** GPU-animated fighters, or plain capsules if the baked data can't be loaded. */
async function createFighterRenderer(scene: Scene, camera: ArcRotateCamera, hooks: CasterHooks): Promise<FighterRenderer> {
  registerBlendedVatShaders();
  const materials = createCrowdMaterials(scene);
  try {
    return new CrowdRenderer(scene, camera, hooks, materials, await loadBakedBody(scene, materials, BAKED_URL));
  } catch (err) {
    console.warn("[fighters] baked animation unavailable", err);
    return new CrowdRenderer(scene, camera, hooks, materials, new CapsuleBody(scene, materials, NO_ANIMATION_NOTICE));
  }
}

function gpuName(engine: AbstractEngine): string {
  const info = (engine as unknown as { getGlInfo?: () => { vendor: string; renderer: string; version: string } }).getGlInfo?.();
  if (!info) return "unknown GPU";
  return [info.vendor, info.renderer].filter((s) => s && !/unknown/i.test(s)).join(" ") || "unknown GPU";
}

async function main(): Promise<void> {
  registerBuiltInLoaders();
  const canvas = document.getElementById("renderCanvas") as HTMLCanvasElement;
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  setLoading("Starting the graphics engine…");
  const { engine, kind } = await createEngine(canvas);
  const renderer = kind === "WebGPU" ? "WebGPU" : `WebGL ${(engine as Engine).webGLVersion}`;
  const gpu = gpuName(engine);
  console.info(`[engine] ${renderer} on ${gpu}`);

  const scene = new Scene(engine);
  scene.skipPointerMovePicking = true;

  // Start at the west end, looking down the street toward the plaza.
  const camera = new ArcRotateCamera("camera", Math.PI + 0.5, 0.92, 24, new Vector3(-3, 1, 0), scene);
  camera.lowerBetaLimit = 0.3;
  camera.upperBetaLimit = 1.35;
  camera.lowerRadiusLimit = 6;
  camera.upperRadiusLimit = 48;
  camera.wheelDeltaPercentage = 0.01;
  camera.panningSensibility = 70;
  camera.mapPanning = true;
  camera.inertia = 0.85;
  camera.fov = 0.8;
  camera.minZ = 0.3;
  camera.maxZ = 800;
  camera.attachControl(canvas, true);

  const mats = await createMaterials(scene, setLoading);
  setLoading("Raising the ruins…");
  await new Promise((r) => requestAnimationFrame(r));
  const street = buildStreet(scene, mats);
  const atmo = new Atmosphere(scene, street);

  const quality = new Quality(engine, scene, camera, atmo, mats.textures, street.receivers, gpu);
  for (const m of street.casters) quality.addCaster(m);

  setLoading("Summoning the warbands…");
  const fighterRenderer = await createFighterRenderer(scene, camera, quality);
  const fighters = new Fighters(scene, atmo, fighterRenderer);
  fighters.setCount(FIGHTER_COUNTS[0]);

  const otherEngine = kind === "WebGPU" ? "webgl" : "webgpu";
  const hud = new Hud(
    document.getElementById("hud")!,
    {
      renderer,
      gpu,
      switchTo: kind === "WebGPU" ? "WebGL" : "WebGPU",
      switchUrl: `?engine=${otherEngine}`,
    },
    {
      onQuality: (l) => (l === "auto" ? quality.setAuto() : quality.setManual(l)),
      onFighters: (n) => {
        fighters.setCount(n);
        hud.setFighters(n);
      },
    },
  );
  quality.onChange = () => hud.setQuality(quality.mode, quality.level);
  quality.setAuto();
  hud.setFighters(fighters.count);
  if (fighterRenderer.notice) hud.setNote(fighterRenderer.notice);

  scene.onPointerObservable.add((pi) => {
    if (pi.type !== PointerEventTypes.POINTERTAP || (pi.event as PointerEvent).button !== 0) return;
    const fighterId = fighterRenderer.pick(scene.pointerX, scene.pointerY);
    if (fighterId !== null) {
      fighters.tapFighter(fighterId);
      return;
    }
    const hit = scene.pick(scene.pointerX, scene.pointerY, (m) => (m.metadata as { pick?: string } | null)?.pick === "ground");
    if (hit?.pickedPoint) fighters.tapGround(hit.pickedPoint.x, hit.pickedPoint.z);
  });

  const instr = new SceneInstrumentation(scene);
  // CPU time per frame. If the frame time is much longer than this, the GPU is the limit.
  instr.captureFrameTime = true;
  let hudTimer = 0;
  scene.onBeforeRenderObservable.add(() => {
    const dt = Math.min(engine.getDeltaTime() / 1000, 0.1);
    atmo.update(dt);
    fighters.update(dt);
    quality.update(dt);
    const t = camera.target;
    t.x = Math.max(-24, Math.min(24, t.x));
    t.z = Math.max(-12, Math.min(12, t.z));
    t.y = 1;
  });
  // Per-frame counters are only complete after the frame has rendered.
  scene.onAfterRenderObservable.add(() => {
    hudTimer += engine.getDeltaTime() / 1000;
    if (hudTimer > 0.25) {
      hudTimer = 0;
      hud.update({
        fps: engine.getFps(),
        width: engine.getRenderWidth(),
        height: engine.getRenderHeight(),
        drawCalls: instr.drawCallsCounter.current,
        cpuMs: instr.frameTimeCounter.lastSecAverage,
        particles: scene.getActiveParticles(),
      });
    }
  });

  engine.runRenderLoop(() => scene.render());
  window.addEventListener("resize", () => {
    quality.updateResolution();
    engine.resize();
  });
  loadingEl.classList.add("hidden");
  // Time from opening the page until the scene is ready.
  console.info(`[startup] ready in ${Math.round(performance.now())} ms`);

  // Handy for poking at the scene from the browser console. shot("name") saves the
  // current frame to .screenshots/name.png (dev server only).
  const shot = async (name: string) => {
    const data = await Tools.CreateScreenshotAsync(engine, camera, { precision: 1 });
    const res = await fetch(`/__screenshot?name=${encodeURIComponent(name)}`, { method: "POST", body: data });
    return res.json();
  };
  (window as unknown as Record<string, unknown>).lootingHell = { engine, scene, camera, quality, fighters, atmo, shot };
}

main().catch((err) => {
  console.error(err);
  setLoading(`Something broke: ${err instanceof Error ? err.message : String(err)}`);
});
