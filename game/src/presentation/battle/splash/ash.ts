import type { RandomSource } from "../../../domain/ports/randomSource";
import type { FieldSize, ParticleRules } from "../../title/particleField";
import { between, oneOf, TAU } from "../../title/styles/kit";

const GREYS = ["148,142,134", "112,107,101", "84,80,76", "176,168,156"];
/** One flake for this many square pixels of screen, up to a ceiling. */
const SCREEN_PER_FLAKE = 9000;
const MAX_FLAKES = 110;
/** What the air leaves of a thrown flake's speed after a second: it is flung out, and then hangs. */
const LEFT_BY_AIR = 0.04;
/** How fast ash comes down in the end, in pixels a second. */
const FALL_SPEED = 34;

/** A flake of ash: one that drifts down for as long as it is on screen, or, with a `life`, one shaken off a title that hangs in the air and fades. */
export interface Flake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  readonly r: number;
  phase: number;
  readonly spin: number;
  readonly colour: string;
  life: number | null;
}

/** Ash drifting down over a whole window. */
export function fallingAsh(random: RandomSource, view: Window | null): ParticleRules<Flake> {
  const area = (view?.innerWidth ?? 0) * (view?.innerHeight ?? 0);
  return {
    count: Math.min(MAX_FLAKES, Math.round(area / SCREEN_PER_FLAKE)),
    spawn: (size, first) => driftingFlake(random, size, first),
    step: moveFlake,
    draw: drawFlake,
  };
}

/** Ash shaken off a title this wide in every direction, at up to `power` pixels a second. */
export function shakenOff(random: RandomSource, from: { readonly x: number; readonly y: number }, width: number, count: number, power: number): Flake[] {
  return Array.from({ length: count }, () => {
    const angle = between(random, 0, TAU);
    const speed = between(random, 0.3, 1) * power;
    return { ...flake(random), x: from.x + between(random, -0.5, 0.5) * width, y: from.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: between(random, 0.9, 2.2) };
  });
}

/** A flake on its way down: anywhere on the screen at `first`, later from over its top edge. */
function driftingFlake(random: RandomSource, size: FieldSize, first: boolean): Flake {
  return { ...flake(random), x: between(random, 0, size.w), y: first ? between(random, 0, size.h) : -between(random, 0, 40) };
}

function flake(random: RandomSource): Flake {
  return { x: 0, y: 0, vx: between(random, -16, 6), vy: between(random, 0.5, 1.4) * FALL_SPEED, r: between(random, 0.8, 3), phase: between(random, 0, TAU), spin: between(random, 0.6, 2.4), colour: oneOf(random, GREYS), life: null };
}

/** Moves a flake on; false once it has faded or left the screen. */
function moveFlake(p: Flake, dt: number, size: FieldSize): boolean {
  p.phase += dt * p.spin;
  if (p.life !== null) {
    const left = LEFT_BY_AIR ** dt;
    p.vx *= left;
    p.vy = FALL_SPEED + (p.vy - FALL_SPEED) * left;
    p.life -= dt;
    if (p.life <= 0) return false;
  }
  p.x += (p.vx + Math.sin(p.phase) * 12) * dt;
  p.y += p.vy * dt;
  return p.y < size.h + 40;
}

/** Draws a flake turning as it falls: a dull scrap, thin as it turns edge-on. */
function drawFlake(context: CanvasRenderingContext2D, p: Flake): void {
  context.fillStyle = `rgba(${p.colour},${0.75 * Math.min(1, p.life ?? 1)})`;
  context.beginPath();
  context.ellipse(p.x, p.y, p.r, p.r * (0.25 + 0.6 * Math.abs(Math.cos(p.phase * 1.7))), p.phase, 0, TAU);
  context.fill();
}
