import coinArt from "../art/coin.webp";
import type { TitleStyle } from "../titleStyle";
import { between, oneOf, pointIn, replay } from "./kit";
import "./emblem.css";

interface Crumb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  colour: string;
  life: number;
}

const NAME = "LOOTING HELL";
const CRUMB_COLOURS = ["110,10,18", "224,176,68"];
const CRUMB_GRAVITY = 600;
/** Where the bite is taken out of the coin, as fractions of its box. */
const BITE = { x: 0.93, y: 0.3 } as const;
const BITE_SPREAD = 0.06;
const FIRST_CRUMBS_MS = 1350;
const CRUMBS_EVERY_MS = 5200;

/** A bitten gold coin spins down onto a quiet ground; the name rises beneath it, letter by letter. */
export const EMBLEM: TitleStyle = {
  id: "emblem",
  name: "Emblem",
  introMs: 2600,
  mount(host) {
    const { random } = host;
    const letters = NAME.split("").map((letter, i) => (letter === " " ? " " : `<span aria-hidden="true" style="--i:${i}">${letter}</span>`)).join("");
    host.art.innerHTML = `<div class="em-coin"><div class="em-shadow"></div><div class="em-drop"><div class="em-sway"><img src="${coinArt}" alt=""><div class="em-sheen"></div></div></div></div><h1 class="em-name" aria-label="Looting Hell">${letters}</h1><div class="em-rule"></div>`;
    const coin = host.art.querySelector(".em-coin") as HTMLElement;
    const sway = host.art.querySelector(".em-sway") as HTMLElement;
    sway.addEventListener("animationend", (event) => {
      if (event.animationName === "em-flip") sway.classList.remove("em-flip");
    });
    const crumbs = host.particles<Crumb>(
      {
        count: 0,
        spawn: () => ({ x: 0, y: 0, vx: 0, vy: 0, size: 0, colour: "", life: 0 }),
        step: (p, dt) => {
          p.vy += CRUMB_GRAVITY * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          return (p.life -= dt) > 0;
        },
        draw: (context, p) => {
          context.globalAlpha = Math.min(1, p.life * 1.5);
          context.fillStyle = `rgb(${p.colour})`;
          context.fillRect(p.x, p.y, p.size, p.size);
          context.globalAlpha = 1;
        },
      },
      "front",
    );
    const crumble = (count: number, power: number) =>
      crumbs.burst(
        Array.from({ length: count }, () => {
          const from = pointIn(coin, BITE.x, BITE.y + between(random, -BITE_SPREAD, BITE_SPREAD));
          return { ...from, vx: between(random, 10, 60) * power, vy: between(random, -80, 0) * power, size: between(random, 1.5, 3.5), colour: oneOf(random, CRUMB_COLOURS), life: between(random, 0.6, 1.1) };
        }),
      );
    host.after(FIRST_CRUMBS_MS, () => crumble(6, 1));
    host.every(CRUMBS_EVERY_MS, () => {
      if (!host.screen.ownerDocument.hidden) crumble(3, 1);
    });
    return {
      cue(cue) {
        if (cue.type === "opened") replay(sway, "em-flip");
        if (cue.type !== "chosen") return;
        replay(sway, "em-flip");
        crumble(8, 1.6);
      },
    };
  },
};
