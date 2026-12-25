import type { RandomSource } from "../../../domain/ports/randomSource";
import type { FieldSize } from "../particleField";
import type { TitleStyle } from "../titleStyle";
import type { Ember } from "./embers";
import { drawEmber, emberCount, eruption, moveEmber, risingEmber } from "./embers";
import { between, centreOf, pointIn, replay, TAU, TITLE_ART } from "./kit";
import "./moltenMotion.css";
import "./molten.css";

/** An ember, or now and then a gold coin falling among them. */
interface Mote extends Ember {
  readonly coin: boolean;
}

/** The skull's eyes and the drips' tips, as percentages and pixels of the 960 × 928 picture. */
const EYES = [[45.4, 24.6], [54.2, 24.6]] as const;
const DRIPS = [[88, 595], [176, 592], [266, 810], [355, 792], [433, 732], [586, 722], [741, 800], [853, 602], [880, 588]] as const;
const ART_W = 960;
const ART_H = 928;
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
    const motes = host.particles<Mote>(
      {
        count: emberCount(host.screen.ownerDocument.defaultView),
        spawn: (size, first) => (random.next() < COIN_SHARE ? fallingCoin(random, size, first) : { ...risingEmber(random, size, first), coin: false }),
        step: moveEmber,
        draw: (context, p) => (p.coin ? drawCoin : drawEmber)(context, p),
      },
      "back",
    );
    host.screen.querySelectorAll(".ts-entry").forEach((entry) => entry.insertAdjacentHTML("beforeend", '<span class="mg-fire"></span>'));
    const flash = host.front.querySelector(".mg-flash") as HTMLElement;
    const erupt = (from: { x: number; y: number }, count: number, power: number) => motes.burst(eruption(random, from, count, power).map((ember) => ({ ...ember, coin: false })));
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

/** A coin falls among the embers: larger, down instead of up, and at `first` from up to a screen's height above. */
function fallingCoin(random: RandomSource, size: FieldSize, first: boolean): Mote {
  return { ...risingEmber(random, size, first), y: first ? between(random, -size.h, size.h) : -30, r: between(random, 7, 14), vy: between(random, 40, 90), coin: true };
}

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
