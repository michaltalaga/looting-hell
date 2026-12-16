import type { TitleStyle } from "../titleStyle";
import { between, centreOf, oneOf, pointIn, replay, TAU, TITLE_ART } from "./kit";
import "./molten.css";

interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  phase: number;
  spin: number;
  colour: string;
  coin: boolean;
  gravity: number;
  life: number | null;
}

const EMBERS = ["255,106,0", "255,160,40", "255,210,120", "230,60,0"];
/** The skull's eyes and the drips' tips, as percentages and pixels of the 960 × 928 picture. */
const EYES = [[45.4, 24.6], [54.2, 24.6]] as const;
const DRIPS = [[88, 595], [176, 592], [266, 810], [355, 792], [433, 732], [586, 722], [741, 800], [853, 602], [880, 588]] as const;
const ART_W = 960;
const ART_H = 928;
/** One ember for this many square pixels of screen, up to a ceiling. */
const SCREEN_PER_EMBER = 9000;
const MAX_EMBERS = 110;
const COIN_SHARE = 0.07;
const SLAM_LANDS_MS = 900;
const IMPACT_EMBERS = 90;
const CHOICE_EMBERS = 50;

/** Cracked, burning gold letters under a horned skull, out of the dark. */
export const MOLTEN_GOLD: TitleStyle = {
  id: "molten",
  name: "Molten gold",
  introMs: 1700,
  mount(host) {
    const { random } = host;
    host.back.innerHTML = '<div class="mg-lava"></div>';
    host.front.innerHTML = '<div class="mg-flash"></div>';
    host.art.innerHTML = `<div class="mg-halo"></div><img src="${TITLE_ART}molten.webp" alt="Looting Hell">${EYES.map(([x, y]) => `<span class="mg-eye" style="left:${x}%;top:${y}%"></span>`).join("")}${
      DRIPS.map(
        ([x, y], i) => `<span class="mg-drip" style="left:${((x / ART_W) * 100).toFixed(2)}%;top:${((y / ART_H) * 100).toFixed(2)}%;--t:${(2.6 + ((i * 0.73) % 1.8)).toFixed(2)}s;--d:${(1 + ((i * 1.31) % 2.5)).toFixed(2)}s;--fall:${14 + ((i * 7) % 12)}cqh"></span>`,
      ).join("")
    }`;
    const view = host.screen.ownerDocument.defaultView;
    const area = (view?.innerWidth ?? 0) * (view?.innerHeight ?? 0);
    const motes = host.particles<Mote>(
      {
        count: Math.min(MAX_EMBERS, Math.round(area / SCREEN_PER_EMBER)),
        spawn: (size, first) => {
          const coin = random.next() < COIN_SHARE;
          return {
            coin,
            x: between(random, 0, size.w),
            y: coin ? (first ? between(random, -size.h, size.h) : -30) : first ? between(random, 0, size.h) : size.h + between(random, 0, 40),
            r: coin ? between(random, 7, 14) : between(random, 0.8, 2.6),
            vy: coin ? between(random, 40, 90) : -between(random, 30, 110),
            vx: between(random, -10, 10),
            phase: between(random, 0, TAU),
            spin: between(random, 2, 5),
            colour: oneOf(random, EMBERS),
            gravity: 0,
            life: null,
          };
        },
        step: (p, dt, size) => {
          p.phase += dt * p.spin;
          p.x += (p.vx + Math.sin(p.phase * 0.6) * 14) * dt;
          p.vy += p.gravity * dt;
          p.y += p.vy * dt;
          if (p.life !== null && (p.life -= dt) <= 0) return false;
          return p.y > -40 && p.y < size.h + 40;
        },
        draw: (context, p) => {
          if (p.coin) return drawCoin(context, p);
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
        },
      },
      "back",
    );
    host.screen.querySelectorAll(".ts-entry").forEach((entry) => entry.insertAdjacentHTML("beforeend", '<span class="mg-fire"></span>'));
    const flash = host.front.querySelector(".mg-flash") as HTMLElement;
    const erupt = (from: { x: number; y: number }, count: number, power: number) =>
      motes.burst(
        Array.from({ length: count }, () => {
          const angle = between(random, -Math.PI, 0);
          const speed = between(random, 0.3, 1) * power;
          return { x: from.x, y: from.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, r: between(random, 1, 3.4), phase: between(random, 0, 6), spin: between(random, 2, 6), colour: oneOf(random, EMBERS), coin: false, gravity: 260, life: between(random, 0.7, 1.6) };
        }),
      );
    host.after(SLAM_LANDS_MS, () => {
      if (host.screen.classList.contains("is-skipped")) return;
      replay(host.stage, "mg-shake");
      replay(flash, "mg-go");
      erupt(pointIn(host.art, 0.5, 0.55), IMPACT_EMBERS, 520);
    });
    return {
      cue(cue, entry) {
        if (cue.type === "opened") replay(host.stage, "mg-shake");
        if (cue.type !== "chosen" || !entry) return;
        replay(host.stage, "mg-shake");
        erupt(centreOf(entry), CHOICE_EMBERS, 340);
      },
    };
  },
};

/** A gold coin turning as it falls: narrower as it turns edge-on, darker on its back. */
function drawCoin(context: CanvasRenderingContext2D, p: Mote): void {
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
