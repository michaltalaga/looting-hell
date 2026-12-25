import type { TitleStyle } from "../titleStyle";
import { eruption, risingEmbers } from "./embers";
import { centreOf, pointIn, replay, TITLE_ART } from "./kit";
import "./moltenMotion.css";
import "./molten.css";

/** The skull's eyes and the drips' tips, as percentages and pixels of the 960 × 928 picture. */
const EYES = [[45.4, 24.6], [54.2, 24.6]] as const;
const DRIPS = [[88, 595], [176, 592], [266, 810], [355, 792], [433, 732], [586, 722], [741, 800], [853, 602], [880, 588]] as const;
const ART_W = 960;
const ART_H = 928;
/** How many of the embers are gold coins falling. */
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
    const embers = host.particles(risingEmbers(random, host.screen.ownerDocument.defaultView, COIN_SHARE), "back");
    host.screen.querySelectorAll(".ts-entry").forEach((entry) => entry.insertAdjacentHTML("beforeend", '<span class="mg-fire"></span>'));
    const flash = host.front.querySelector(".mg-flash") as HTMLElement;
    const erupt = (from: { x: number; y: number }, count: number, power: number) => embers.burst(eruption(random, from, count, power));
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
