import type { RandomSource } from "../../../../domain/ports/randomSource";
import type { FieldSize, ParticleRules } from "../particleField";
import { between, oneOf, TAU } from "./kit";

const EMBERS = ["255,106,0", "255,160,40", "255,210,120", "230,60,0"];
/** One ember for this many square pixels of screen, up to a ceiling. */
const SCREEN_PER_EMBER = 9000;
const MAX_EMBERS = 110;

/** A glowing speck: one that rises and flickers for as long as it is on screen, or, with a `life`, one thrown out that falls and dies. Or a gold coin falling among them. */
export interface Ember {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  phase: number;
  spin: number;
  colour: string;
  gravity: number;
  life: number | null;
  readonly coin: boolean;
}

/** Embers rising over a whole window, this share of them gold coins falling instead. */
export function risingEmbers(random: RandomSource, view: Window | null, coinShare: number): ParticleRules<Ember> {
  const area = (view?.innerWidth ?? 0) * (view?.innerHeight ?? 0);
  return {
    count: Math.min(MAX_EMBERS, Math.round(area / SCREEN_PER_EMBER)),
    spawn: (size, first) => (random.next() < coinShare ? fallingCoin : risingEmber)(random, size, first),
    step: moveEmber,
    draw: (context, p) => (p.coin ? drawCoin : drawEmber)(context, p),
  };
}

/** Embers thrown up from a spot in every direction, at up to `power` pixels a second. */
export function eruption(random: RandomSource, from: { readonly x: number; readonly y: number }, count: number, power: number): Ember[] {
  return Array.from({ length: count }, () => {
    const angle = between(random, -Math.PI, 0);
    const speed = between(random, 0.3, 1) * power;
    return { x: from.x, y: from.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, r: between(random, 1, 3.4), phase: between(random, 0, 6), spin: between(random, 2, 6), colour: oneOf(random, EMBERS), gravity: 260, life: between(random, 0.7, 1.6), coin: false };
  });
}

/** An ember on its way up: anywhere on the screen at `first`, later from under its bottom edge. */
function risingEmber(random: RandomSource, size: FieldSize, first: boolean): Ember {
  return {
    x: between(random, 0, size.w),
    y: first ? between(random, 0, size.h) : size.h + between(random, 0, 40),
    r: between(random, 0.8, 2.6),
    vy: -between(random, 30, 110),
    vx: between(random, -10, 10),
    phase: between(random, 0, TAU),
    spin: between(random, 2, 5),
    colour: oneOf(random, EMBERS),
    gravity: 0,
    life: null,
    coin: false,
  };
}

/** A coin falls among the embers: larger, down instead of up, and at `first` from up to a screen's height above. */
function fallingCoin(random: RandomSource, size: FieldSize, first: boolean): Ember {
  return { ...risingEmber(random, size, first), y: first ? between(random, -size.h, size.h) : -30, r: between(random, 7, 14), vy: between(random, 40, 90), coin: true };
}

/** Moves an ember on; false once it has burnt out or left the screen. */
function moveEmber(p: Ember, dt: number, size: FieldSize): boolean {
  p.phase += dt * p.spin;
  p.x += (p.vx + Math.sin(p.phase * 0.6) * 14) * dt;
  p.vy += p.gravity * dt;
  p.y += p.vy * dt;
  if (p.life !== null && (p.life -= dt) <= 0) return false;
  return p.y > -40 && p.y < size.h + 40;
}

/** Draws an ember with the glow round it. */
function drawEmber(context: CanvasRenderingContext2D, p: Ember): void {
  const alpha = p.life === null ? 0.5 + 0.5 * Math.sin(p.phase * 2) : Math.min(1, p.life * 2);
  context.globalCompositeOperation = "lighter";
  context.fillStyle = `rgba(${p.colour},${alpha})`;
  context.beginPath();
  context.arc(p.x, p.y, p.r, 0, TAU);
  context.fill();
  context.fillStyle = `rgba(${p.colour},${alpha * 0.18})`;
  context.beginPath();
  context.arc(p.x, p.y, p.r * 3.2, 0, TAU);
  context.fill();
  context.globalCompositeOperation = "source-over";
}

/** A gold coin turning as it falls: narrower as it turns edge-on, darker on its back. */
function drawCoin(context: CanvasRenderingContext2D, p: Ember): void {
  const facing = Math.cos(p.phase);
  context.save();
  context.translate(p.x, p.y);
  context.scale(Math.abs(facing) * 0.9 + 0.1, 1);
  context.fillStyle = facing > 0 ? "#f2c14e" : "#b9761a";
  context.beginPath();
  context.arc(0, 0, p.r, 0, TAU);
  context.fill();
  context.strokeStyle = "#7a4a10";
  context.lineWidth = 1.5;
  context.beginPath();
  context.arc(0, 0, p.r * 0.72, 0, TAU);
  context.stroke();
  context.restore();
}
