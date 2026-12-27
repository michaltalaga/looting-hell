import { Color3, Color4, Scene } from "@babylonjs/core";
import type { DirectionalLight, HemisphericLight } from "@babylonjs/core";
import type { Mood } from "../../../domain/model/battlefield";
import { within } from "../../../domain/shares";

/** Fog on a bright board, and how much thicker it gets on a black one. */
const FOG_DENSITY = 0.006;
const FOG_DENSITY_IN_DARK = 0.014;
const SKY_LIGHT = 1;
const SKY_LIGHT_IN_DARK = 0.3;
const MOON_LIGHT = 2;
const MOON_LIGHT_IN_DARK = 1.9;
const DAY_COLOUR = Color3.FromHexString("#fff0d8");
const NIGHT_COLOUR = Color3.FromHexString("#9fb2e0");

/** What is seen round a cellar. */
const UNDERGROUND = "#070505";

/** Colours what lies beyond the board: its sky, or the dark round its cellars. */
export function showSky(scene: Scene, { sky }: Mood, isUnderground: boolean): void {
  scene.clearColor = Color4.FromHexString(`${isUnderground ? UNDERGROUND : sky}ff`);
}

/** Sets the sky, the fog and the light for how dark and murky a board is. */
export function applyMood(scene: Scene, sky: HemisphericLight, moon: DirectionalLight, mood: Mood): void {
  const dark = within(mood.darkness / 100);
  const fog = Color3.FromHexString(mood.fog);
  showSky(scene, mood, false);
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogColor = fog;
  scene.fogDensity = FOG_DENSITY + (FOG_DENSITY_IN_DARK - FOG_DENSITY) * dark;
  sky.intensity = SKY_LIGHT + (SKY_LIGHT_IN_DARK - SKY_LIGHT) * dark;
  sky.diffuse = Color3.Lerp(DAY_COLOUR, NIGHT_COLOUR, dark);
  sky.groundColor = fog.scale(0.8);
  moon.intensity = MOON_LIGHT + (MOON_LIGHT_IN_DARK - MOON_LIGHT) * dark;
  moon.diffuse = Color3.Lerp(DAY_COLOUR, NIGHT_COLOUR, dark);
}
