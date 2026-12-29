import { fraction } from "../../../battle/fraction";
import type { Spot } from "../../../space/spot";
import { canvasWith } from "../../board/layPicture";
import type { Grain } from "../../board/sheetDrawing";
import type { Wax } from "./foldArt";
import { eased, share } from "./moments";
import type { BrokenSeal } from "./shards";

/** Seconds from the click: the relic comes down and is pressed on, the wax cracks, it falls apart and lets go of what it held, and is gone. */
export const WHEN = { pressed: 0.85, cracks: 1.05, cracked: 2.1, letsGo: 2.32, gone: 3.3 } as const;

/** What a seal breaks with. */
export interface BreakingParts {
  readonly wax: Wax;
  readonly broken: BrokenSeal;
  /** What breaks it: a picture of the relic. */
  readonly relic: HTMLElement;
  readonly grain: Grain;
}

/** How much of the seal's half anything is or moves: how far under its middle the relic's foot is set, how far that comes down from and goes up to, and how far the light round it reaches. */
const RELIC = { stands: 0.62, from: 2.1, to: 1.6, halo: 1.7 } as const;
/** So much room round the seal the pieces need to fall in, in seals. */
const ROOM = { beside: 1.1, over: 0.5, under: 4 } as const;
/** How the pieces fall, in the seal's halves for each second: how much faster every second, how fast apart to the sides and down, and how they turn. The nearer to the middle, the later one comes off. */
const FALL = { faster: 9, aside: 1.5, down: 0.7, turns: 5, later: 0.22, fades: [0.55, 0.95] } as const;
const CRUMBS = { many: 70, faster: 8, later: 0.25, colours: ["#4c0f0d", "#741a14", "#741a14", "#a8362a"] } as const;
/** Seconds that the cracks need to get to the seal's rim, and to go out once it is broken. */
const [SPREADS, GOES_OUT] = [0.6, 0.25] as const;

/** A relic pressed to a seal and the seal breaking, laid over all that is on the screen, as its pieces fall further than the map goes. */
export class SealBreaking {
  readonly element: HTMLElement;
  private readonly parts: BreakingParts;
  private readonly canvas: HTMLCanvasElement;
  private readonly shards: readonly HTMLCanvasElement[];
  /** The seal's half, and where its middle is on the canvas. */
  private readonly half: number;
  private readonly middle: Spot;

  constructor(parts: BreakingParts, makeCanvas: (wide: number, high: number) => HTMLCanvasElement) {
    this.parts = parts;
    const size = parts.wax.picture.width;
    this.half = size / 2;
    this.canvas = makeCanvas(Math.round(size * (1 + 2 * ROOM.beside)), Math.round(size * (1 + ROOM.over + ROOM.under)));
    this.middle = { x: Math.round(this.canvas.width / 2), y: Math.round(size * (ROOM.over + 0.5)) };
    this.shards = parts.broken.shards.flatMap(({ picture }) => canvasWith(picture, makeCanvas) ?? []);
    this.element = document.createElement("div");
    this.element.className = "seal-breaking";
    this.element.setAttribute("aria-hidden", "true");
    this.element.append(this.canvas, parts.relic);
  }

  /** Lays it there: where the middle of the seal is, in the page's pixels from the corner of what it is put into. */
  layAt({ x, y }: Spot): void {
    const { size, isPixelArt } = this.parts.grain;
    this.element.classList.toggle("in-squares", isPixelArt);
    Object.assign(this.element.style, { left: `${x}px`, top: `${y}px` });
    Object.assign(this.canvas.style, { left: `${-this.middle.x * size}px`, top: `${-this.middle.y * size}px`, width: `${this.canvas.width * size}px`, height: `${this.canvas.height * size}px` });
  }

  /** Shows it so many seconds after the click. */
  show(now: number): void {
    const context = this.canvas.getContext("2d") as CanvasRenderingContext2D;
    const falling = now - WHEN.cracked;
    context.clearRect(0, 0, this.canvas.width, this.canvas.height);
    context.imageSmoothingEnabled = !this.parts.grain.isPixelArt;
    if (falling <= 0) this.whole(context, now);
    else this.pieces(context, falling);
    this.cracks(context, share(now, WHEN.cracks, WHEN.cracks + SPREADS), 1 - share(falling, 0, GOES_OUT));
    if (falling > 0) this.crumbs(context, falling);
    context.globalAlpha = 1;
    this.relic(context, now);
  }

  /** The wax gives a little under the relic. */
  private whole(context: CanvasRenderingContext2D, now: number): void {
    const { lying, round } = this.parts.wax;
    const pressed = now > WHEN.pressed && now < WHEN.cracks ? 1 : 0;
    context.drawImage(lying, this.middle.x - this.half - round, this.middle.y - this.half - round + pressed);
  }

  private pieces(context: CanvasRenderingContext2D, falling: number): void {
    const { half, middle } = this;
    for (const [index, { x, y, away, lean }] of this.parts.broken.shards.entries()) {
      const picture = this.shards[index];
      if (!picture) continue;
      const after = Math.max(0, falling - (1 - away) * FALL.later);
      context.save();
      context.globalAlpha = 1 - share(after, ...FALL.fades);
      context.translate(Math.round(middle.x - half + x + (x - half) * after * FALL.aside), Math.round(middle.y - half + y + (y - half) * after * FALL.down + half * FALL.faster * after * after));
      context.rotate(lean * after * FALL.turns);
      context.drawImage(picture, -Math.round(x), -Math.round(y));
      context.restore();
    }
  }

  /** The wax glows where it breaks, brightest in the middle, where the relic is. */
  private cracks(context: CanvasRenderingContext2D, spread: number, glow: number): void {
    if (spread <= 0 || glow <= 0) return;
    const wide = this.parts.grain.isPixelArt ? 1 : 2.4;
    const aside = (wide - 1) / 2;
    for (const { x, y, away } of this.parts.broken.cracks) {
      if (away > spread * 1.1) continue;
      const heat = Math.max(0, 1 - away * 0.75) * glow;
      context.fillStyle = `rgb(${120 + 135 * heat} ${20 + 180 * heat * heat} ${8 + 90 * heat ** 3})`;
      context.fillRect(this.middle.x - this.half + x - aside, this.middle.y - this.half + y - aside, wide, wide);
    }
  }

  private crumbs(context: CanvasRenderingContext2D, falling: number): void {
    const { half, middle } = this;
    for (let index = 0; index < CRUMBS.many; index += 1) {
      const [turned, far, apart, up, late, large] = [0, 1, 2, 3, 4, 5].map((each) => fraction(index * 6 + each)) as [number, number, number, number, number, number];
      const after = falling - late * CRUMBS.later;
      if (after < 0) continue;
      const [across, down] = [Math.cos(turned * 2 * Math.PI), Math.sin(turned * 2 * Math.PI)];
      const x = middle.x + half * across * (Math.sqrt(far) + (0.5 + apart) * after);
      const y = middle.y + half * (down * Math.sqrt(far) + (0.8 * down - 1.4 * up) * after + CRUMBS.faster * after * after);
      const wide = this.parts.grain.isPixelArt ? 1 + Math.round(large) : 1.5 + 3 * large;
      context.globalAlpha = 1 - share(after, 0.5, 0.95);
      context.fillStyle = CRUMBS.colours[index % CRUMBS.colours.length] as string;
      context.fillRect(Math.round(x), Math.round(y), wide, wide);
    }
  }

  /** It comes down from above, is pressed on, and goes up again as the wax gives. */
  private relic(context: CanvasRenderingContext2D, now: number): void {
    const { half, middle, parts: { relic, grain } } = this;
    const [came, went] = [eased(share(now, 0, WHEN.pressed)), eased(share(now, WHEN.cracks + 0.2, WHEN.cracks + 0.75))];
    const light = share(now, WHEN.pressed, WHEN.cracks) * (1 - went);
    if (light > 0) {
      const halo = context.createRadialGradient(middle.x, middle.y, half * 0.1, middle.x, middle.y, half * RELIC.halo);
      halo.addColorStop(0, `rgb(255 214 130 / ${0.55 * light})`);
      halo.addColorStop(1, "rgb(255 160 60 / 0)");
      context.fillStyle = halo;
      context.fillRect(middle.x - half * 2, middle.y - half * 2, half * 4, half * 4);
    }
    const lifted = half * (RELIC.from * (1 - came) + RELIC.to * went - RELIC.stands);
    relic.style.translate = `-50% ${-Math.round(lifted) * grain.size}px`;
    relic.style.opacity = String(Math.min(1, came * 2) * (1 - went));
  }
}
