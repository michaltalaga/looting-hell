import baseArt from "../art/painting-base.webp";
import signArt from "../art/painting-sign.webp";
import type { TitleStyle } from "../titleStyle";
import { between, oneOf, replay, TAU } from "./kit";
import "./painting.css";

interface Fleck {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  phase: number;
  ember: boolean;
  colour: string;
  gravity: number;
  life: number | null;
}

const ASH = ["200,180,170", "150,130,125", "235,215,200"];
const FIRE = ["255,140,40", "255,190,90"];
const GOLD = ["242,193,78", "255,222,130", "200,140,40"];
const EMBER_SHARE = 0.35;
const FLECK_COUNT = 46;
const COIN_FLECKS = 28;
/** Coins in the painting that glint, in pixels of the 1024 × 1024 picture. */
const COINS = [[330, 995], [362, 996], [398, 993], [582, 996], [612, 985], [642, 1000], [672, 996], [290, 740], [698, 742], [560, 805], [318, 952]] as const;
const ART_SIZE = 1024;
/** Crows: height in the sky (%), seconds to cross, seconds before the first. */
const CROWS = [[8, 22, 0], [14, 30, 9], [4, 26, 17]] as const;
const CROW = '<svg viewBox="0 0 40 20" aria-hidden="true"><g class="pt-wings"><path d="M20 11C14 4 7 3 0 6c6 0 11 2 15 6zM20 11c6-7 13-8 20-5-6 0-11 2-15 6z" fill="#1b1410"/></g><ellipse cx="20" cy="12" rx="4.5" ry="2.6" fill="#1b1410"/><path d="M24 11l4 1-4 1z" fill="#1b1410"/></svg>';

/** An old oil painting of a giant fish over a burning sky, its wooden sign swinging from its lips. */
export const OIL_PAINTING: TitleStyle = {
  id: "painting",
  name: "Oil painting",
  introMs: 1900,
  mount(host) {
    const { random } = host;
    const glints = COINS.map(([x, y], i) => `<span class="pt-glint" style="left:${((x / ART_SIZE) * 100).toFixed(2)}%;top:${((y / ART_SIZE) * 100).toFixed(2)}%;--d:${(1.5 + ((i * 1.13) % 3.6)).toFixed(2)}s"></span>`).join("");
    const crows = CROWS.map(([top, seconds, delay]) => `<span class="pt-crow" style="top:${top}%;--t:${seconds}s;--d:${delay}s">${CROW}</span>`).join("");
    host.back.innerHTML = `<div class="pt-backdrop"></div><div class="pt-canvas"><div class="pt-drift"><img src="${baseArt}" alt=""><div class="pt-sky"></div><div class="pt-lid"></div><div class="pt-sign"><img src="${signArt}" alt="Looting Hell"></div>${glints}${crows}</div></div><div class="pt-shade"></div>`;
    const flecks = host.particles<Fleck>(
      {
        count: FLECK_COUNT,
        spawn: (size, first) => {
          const ember = random.next() < EMBER_SHARE;
          return {
            ember,
            x: between(random, 0, size.w),
            y: first ? between(random, 0, size.h) : ember ? size.h + 10 : -10,
            vy: ember ? -between(random, 25, 60) : between(random, 12, 30),
            vx: between(random, -8, 8),
            r: ember ? between(random, 0.8, 2) : between(random, 1.2, 2.8),
            phase: between(random, 0, TAU),
            colour: oneOf(random, ember ? FIRE : ASH),
            gravity: 0,
            life: null,
          };
        },
        step: (p, dt, size) => {
          p.phase += dt;
          p.x += (p.vx + Math.sin(p.phase) * 10) * dt;
          p.vy += p.gravity * dt;
          p.y += p.vy * dt;
          if (p.life !== null && (p.life -= dt) <= 0) return false;
          return p.y > -20 && p.y < size.h + 20;
        },
        draw: (context, p) => {
          context.globalAlpha = p.life !== null ? Math.min(1, p.life * 2) : p.ember ? 0.5 + 0.5 * Math.sin(p.phase * 4) : 0.55;
          context.fillStyle = `rgb(${p.colour})`;
          context.beginPath();
          if (p.ember) context.arc(p.x, p.y, p.r, 0, TAU);
          else context.ellipse(p.x, p.y, p.r * 1.6, p.r * 0.7, p.phase, 0, TAU);
          context.fill();
          context.globalAlpha = 1;
        },
      },
      "front",
    );
    const sign = host.back.querySelector(".pt-sign") as HTMLElement;
    return {
      cue(cue, entry) {
        if (cue.type === "opened" || cue.type === "chosen") replay(sign, "pt-jolt");
        if (cue.type !== "chosen" || !entry) return;
        const box = entry.getBoundingClientRect();
        flecks.burst(
          Array.from({ length: COIN_FLECKS }, () => {
            const angle = between(random, -2.8, -0.35);
            const speed = between(random, 120, 300);
            return { x: box.left + box.width / 2, y: box.top + 6, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, r: between(random, 2, 3.6), phase: 0, ember: true, colour: oneOf(random, GOLD), gravity: 700, life: between(random, 0.6, 1.1) };
          }),
        );
      },
    };
  },
};
