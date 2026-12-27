import inkArt from "../art/woodcut-ink.webp";
import type { TitleStyle } from "../titleStyle";
import { between, centreOf, replay, TAU } from "./kit";
import "./woodcut.css";

interface Speck {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  colour: string;
  phase: number;
  gravity: number;
  life: number | null;
}

const INK = "28,21,16";
const RED = "161,29,22";
/** The beast's eyes, as fractions of the print. */
const EYES = [
  { x: 40.4, y: 25.05, size: 3.4 },
  { x: 68.3, y: 26.6, size: 2.4 },
];
const DUST_COUNT = 36;
const SPLATTER_DROPS = 26;
const SPLAT_MS = 950;

/** An engraving of the beast and its looters, inked onto old paper by a roller, under candlelight. */
export const WOODCUT: TitleStyle = {
  id: "woodcut",
  name: "Woodcut",
  introMs: 2600,
  mount(host) {
    const { random } = host;
    host.back.innerHTML = '<div class="wc-paper"></div><div class="wc-candle"></div>';
    host.art.innerHTML = `<img class="wc-ink" src="${inkArt}" alt="Looting Hell">${EYES.map((eye) => `<span class="wc-eye" style="left:${eye.x}%;top:${eye.y}%;width:${eye.size}%"></span>`).join("")}<div class="wc-roller"></div>`;
    host.front.innerHTML = '<div class="wc-grain"></div>';
    const specks = host.particles<Speck>(
      {
        count: DUST_COUNT,
        spawn: (size, first) => ({
          x: between(random, 0, size.w),
          y: first ? between(random, 0, size.h) : size.h + 10,
          vx: between(random, -4, 4),
          vy: -between(random, 4, 14),
          r: between(random, 0.5, 1.8),
          alpha: between(random, 0.15, 0.45),
          colour: INK,
          phase: between(random, 0, TAU),
          gravity: 0,
          life: null,
        }),
        step: (p, dt, size) => {
          p.phase += dt * 0.7;
          p.x += (p.vx + Math.sin(p.phase) * 6) * dt;
          p.vy += p.gravity * dt;
          p.y += p.vy * dt;
          if (p.life !== null && (p.life -= dt) <= 0) return false;
          return p.y > -12 && p.y < size.h + 12;
        },
        draw: (context, p) => {
          context.fillStyle = `rgba(${p.colour},${p.life === null ? p.alpha : Math.min(p.alpha, p.life * 2)})`;
          context.beginPath();
          context.arc(p.x, p.y, p.r, 0, TAU);
          context.fill();
        },
      },
      "front",
    );
    const shake = () => replay(host.stage, "wc-shake");
    return {
      cue(cue, entry) {
        if (cue.type === "opened") shake();
        if (cue.type !== "chosen" || !entry) return;
        shake();
        const splat = document.createElement("span");
        splat.className = "wc-splat";
        entry.append(splat);
        host.after(SPLAT_MS, () => splat.remove());
        const from = centreOf(entry);
        specks.burst(
          Array.from({ length: SPLATTER_DROPS }, () => {
            const angle = between(random, 0, TAU);
            const speed = between(random, 60, 260);
            return { x: from.x, y: from.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 60, r: between(random, 1.2, 3.6), alpha: 0.85, colour: RED, phase: 0, gravity: 520, life: between(random, 0.5, 1) };
          }),
        );
      },
    };
  },
};
