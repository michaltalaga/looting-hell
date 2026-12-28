import letteringArt from "../art/cartoon.webp";
import type { TitleStyle } from "../titleStyle";
import { between, pointIn, replay, TAU } from "./kit";
import "./cartoon.css";

interface Coin {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  phase: number;
  spin: number;
  bounces: number;
  gravity: number;
}

const GRAVITY = 1300;
/** Coins drifting down all the time fall slower than coins thrown. */
const DRIFT_GRAVITY_SHARE = 0.35;
const FLOOR_BOUNCE = -0.55;
const FLOOR_DRAG = 0.8;
const MAX_BOUNCES = 2;
const DRIFTING_COINS = 7;
/** Where the imp's sack is, as fractions of the picture. */
const SACK = { x: 0.662, y: 0.16 } as const;
const SACK_EVERY_MS = 700;
const CHOICE_COINS = 14;
/** Speed lines behind the running imp and puffs of dust at its feet, as percentages of the picture. */
const SPEED_LINES = [[21, 13, 7, 0], [19, 20, 9, 0.25], [22, 27, 6, 0.45]] as const;
const PUFFS = [[28, 30, 0], [30, 31, 0.45]] as const;

/** A sticker logo bouncing on a spinning sunburst; the imp's sack spills coins. */
export const CARTOON: TitleStyle = {
  id: "cartoon",
  name: "Cartoon",
  introMs: 1500,
  mount(host) {
    const { random } = host;
    host.back.innerHTML = '<div class="ct-burst"></div><div class="ct-vignette"></div>';
    host.art.innerHTML = `<div class="ct-bob">${SPEED_LINES.map(([x, y, w, d]) => `<span class="ct-speed" style="left:${x}%;top:${y}%;width:${w}%;--d:${d}s"></span>`).join("")}${PUFFS.map(([x, y, d]) => `<span class="ct-puff" style="left:${x}%;top:${y}%;--d:${d}s"></span>`).join("")}<img src="${letteringArt}" alt="Looting Hell"></div>`;
    const bob = host.art.querySelector(".ct-bob") as HTMLElement;
    bob.addEventListener("animationend", (event) => {
      if (event.animationName === "ct-jump") bob.classList.remove("ct-jump");
    });
    const coins = host.particles<Coin>(
      {
        count: DRIFTING_COINS,
        spawn: (size, first) => ({
          x: between(random, 0, size.w),
          y: first ? between(random, -size.h, 0) : between(random, -200, -30),
          vx: between(random, -30, 30),
          vy: between(random, 0, 80),
          r: between(random, 9, 15),
          phase: between(random, 0, TAU),
          spin: between(random, 4, 9),
          bounces: 0,
          gravity: GRAVITY * DRIFT_GRAVITY_SHARE,
        }),
        step: (p, dt, size) => {
          p.phase += dt * p.spin;
          p.vy += p.gravity * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.y > size.h - p.r && p.vy > 0) {
            p.y = size.h - p.r;
            p.vy *= FLOOR_BOUNCE;
            p.vx *= FLOOR_DRAG;
            if (++p.bounces > MAX_BOUNCES) return false;
          }
          return p.x > -40 && p.x < size.w + 40;
        },
        draw: drawCoin,
      },
      "back",
    );
    const toss = (from: { x: number; y: number }, count: number, spread: number, up: number) =>
      coins.burst(
        Array.from({ length: count }, () => ({ x: from.x, y: from.y, vx: between(random, -spread, spread), vy: -between(random, up * 0.6, up), r: between(random, 8, 13), phase: between(random, 0, TAU), spin: between(random, 6, 12), bounces: 0, gravity: GRAVITY })),
      );
    host.every(SACK_EVERY_MS, () => {
      if (host.screen.dataset["stage"] !== "intro" && !host.screen.ownerDocument.hidden) toss(pointIn(host.art, SACK.x, SACK.y), 1, 160, 620);
    });
    return {
      cue(cue, entry) {
        if (cue.type === "opened") replay(bob, "ct-jump");
        if (cue.type !== "chosen" || !entry) return;
        replay(bob, "ct-jump");
        toss(pointIn(entry, 0.5, 0), CHOICE_COINS, 260, 760);
      },
    };
  },
};

/** A fat outlined coin, narrower as it turns edge-on, with a shine. */
function drawCoin(context: CanvasRenderingContext2D, p: Coin): void {
  const facing = Math.cos(p.phase);
  context.save();
  context.translate(p.x, p.y);
  context.scale(Math.abs(facing) * 0.85 + 0.15, 1);
  context.lineWidth = 2.5;
  context.strokeStyle = "#1d0b07";
  context.fillStyle = facing > 0 ? "#ffd21a" : "#e9a400";
  context.beginPath();
  context.arc(0, 0, p.r, 0, TAU);
  context.fill();
  context.stroke();
  context.fillStyle = "#fff3a0";
  context.beginPath();
  context.arc(-p.r * 0.3, -p.r * 0.3, p.r * 0.28, 0, TAU);
  context.fill();
  context.restore();
}
