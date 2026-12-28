import pageArt from "../art/manuscript.webp";
import type { TitleStyle } from "../titleStyle";
import { between, centreOf, oneOf, replay, TAU } from "./kit";
import "./manuscript.css";

interface Flake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  spin: number;
  colour: string;
  gravity: number;
  life: number | null;
}

const GOLD = ["#e8c35a", "#c9a13b", "#f4dc8a", "#a8802a"];
/** Points on the gold leaf where a glint flashes, as percentages of the page. */
const GLINTS = [[31.6, 63.4], [34.1, 30.3], [55.2, 39.7], [10.3, 43.8], [48.1, 31.3], [31.9, 57.6], [70.6, 30.3], [69.3, 56.1], [31.5, 69.8], [58, 30.2], [10.5, 38.4], [39.9, 61], [16, 35.7], [70.5, 40.2], [25.6, 44.5], [78.6, 30.1], [59.1, 57.3], [70.4, 82.2], [82.1, 35]] as const;
const GLINT_DELAY_S = 2.6;
const GLINT_SPREAD_S = 4;
const FLAKE_COUNT = 26;
const BURST_FLAKES = 30;
/** How far left of a line's first letter the imp sits. */
const IMP_OFFSET_PX = 42;
const IMP = '<svg viewBox="0 0 40 44" aria-hidden="true"><path d="M13 9 9 1l6 5zM27 9l4-8-6 5z" fill="#6e130d"/><path d="M27 33q9 3 8-6t3-6" fill="none" stroke="#4a120c" stroke-width="1.6"/><path d="M14 27l-6-5M26 27l6-4M16 37l-2 5M24 37l2 5" stroke="#4a120c" stroke-width="2.2" stroke-linecap="round"/><path d="M32 23l1-7m-3 2 3-2 3 2" stroke="#8a6a1c" stroke-width="1.4" fill="none"/><ellipse cx="20" cy="30" rx="7.5" ry="8" fill="#b3261e" stroke="#4a120c" stroke-width="1.3"/><circle cx="20" cy="15" r="8.5" fill="#c4352a" stroke="#4a120c" stroke-width="1.3"/><circle cx="17" cy="13.5" r="1.6" fill="#fff4c8"/><circle cx="23" cy="13.5" r="1.6" fill="#fff4c8"/><path d="M15.5 18q4.5 3.5 9 0" stroke="#4a120c" fill="none" stroke-width="1.3"/></svg>';
const FRAMES = '<svg class="ms-frame" aria-hidden="true"><rect width="100%" height="100%" rx="4" pathLength="1" stroke="#b3261e"/></svg><svg class="ms-frame ms-inner" aria-hidden="true"><rect width="100%" height="100%" rx="2" pathLength="1" stroke="#23408e"/></svg>';

/** An illuminated manuscript page, painted in from its great initial, gold leaf glinting. */
export const MANUSCRIPT: TitleStyle = {
  id: "manuscript",
  name: "Manuscript",
  introMs: 2700,
  mount(host) {
    const { random } = host;
    host.back.innerHTML = '<div class="ms-vellum"></div><div class="ms-grain"></div>';
    host.art.innerHTML = `<img src="${pageArt}" alt="Looting Hell"><div class="ms-gild"><div class="ms-sheen"></div></div>${GLINTS.map(([x, y], i) => `<span class="ms-glint" style="left:${x}%;top:${y}%;--d:${(GLINT_DELAY_S + ((i * 1.37) % GLINT_SPREAD_S)).toFixed(2)}s"></span>`).join("")}`;
    const menu = host.screen.querySelector(".ts-menu") as HTMLElement;
    menu.insertAdjacentHTML("afterbegin", `${FRAMES}<div class="ms-imp">${IMP}</div>`);
    const imp = menu.querySelector(".ms-imp") as HTMLElement;
    const flakes = host.particles<Flake>(
      {
        count: FLAKE_COUNT,
        spawn: (size, first) => ({
          x: between(random, 0, size.w),
          y: first ? between(random, 0, size.h) : -10,
          vx: 0,
          vy: between(random, 10, 26),
          size: between(random, 2.5, 6),
          phase: between(random, 0, TAU),
          spin: between(random, 1.5, 4),
          colour: oneOf(random, GOLD),
          gravity: 0,
          life: null,
        }),
        step: (p, dt, size) => {
          p.phase += dt * p.spin;
          p.x += (p.vx + Math.sin(p.phase * 0.5) * 12) * dt;
          p.vy = p.gravity ? Math.min(p.vy + p.gravity * dt, 40) : p.vy;
          p.y += p.vy * dt;
          if (p.life !== null && (p.life -= dt) <= 0) return false;
          return p.y < size.h + 12;
        },
        draw: (context, p) => {
          context.save();
          context.translate(p.x, p.y);
          context.rotate(p.phase * 0.6);
          context.scale(Math.cos(p.phase), 1);
          context.globalAlpha = p.life === null ? 0.85 : Math.min(1, p.life * 2);
          context.fillStyle = p.colour;
          context.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.8);
          context.restore();
        },
      },
      "front",
    );
    const placeImp = (entry: HTMLElement) => {
      imp.style.transform = `translate(${entry.offsetLeft - IMP_OFFSET_PX}px,${entry.offsetTop}px)`;
    };
    return {
      cue(cue, entry) {
        if (!entry) return;
        placeImp(entry);
        if (cue.type === "moved") replay(imp, "ms-hop");
        if (cue.type !== "chosen") return;
        replay(imp, "ms-spin");
        const from = centreOf(entry);
        flakes.burst(
          Array.from({ length: BURST_FLAKES }, () => {
            const angle = between(random, -3, -0.14);
            const speed = between(random, 80, 240);
            return { x: from.x, y: from.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, size: between(random, 3, 7), phase: between(random, 0, 6), spin: between(random, 4, 9), colour: oneOf(random, GOLD), gravity: 400, life: between(random, 0.8, 1.4) };
          }),
        );
      },
    };
  },
};
