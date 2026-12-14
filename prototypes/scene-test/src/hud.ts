// The on-screen panel: frame rate, renderer, GPU, quality and fighter controls.

import { LEVEL_NAMES } from "./quality";

export interface HudStats {
  fps: number;
  width: number;
  height: number;
  drawCalls: number;
  particles: number;
  /** CPU time spent per frame, in milliseconds. */
  cpuMs: number;
}

export interface HudCallbacks {
  onQuality(level: number | "auto"): void;
  onFighters(count: number): void;
}

export const FIGHTER_COUNTS = [10, 20, 30, 100, 200];

export class Hud {
  private fps: HTMLElement;
  private stats: HTMLElement;
  private qstate: HTMLElement;
  private note: HTMLElement;
  private qButtons: HTMLButtonElement[];
  private fButtons: HTMLButtonElement[];
  private smoothed = 0;

  constructor(root: HTMLElement, info: { renderer: string; gpu: string; switchTo: string; switchUrl: string }, cb: HudCallbacks) {
    root.innerHTML = `
      <div class="title">LOOTING HELL · SCENE TEST</div>
      <div class="fps"><span data-k="fps">--</span> <small>fps</small></div>
      <div class="small" data-k="stats"></div>
      <div class="small">${info.renderer} · ${info.gpu}</div>
      <div class="label">Quality</div>
      <div class="btns" data-k="quality">
        <button data-q="auto">Auto</button>
        ${LEVEL_NAMES.map((n, i) => `<button data-q="${i}">${n}</button>`).join("")}
      </div>
      <div class="small" data-k="qstate"></div>
      <div class="label">Fighters</div>
      <div class="btns" data-k="fighters">
        ${FIGHTER_COUNTS.map((n) => `<button data-f="${n}">${n}</button>`).join("")}
      </div>
      <div class="small" style="margin-top:8px"><a href="${info.switchUrl}">Switch to ${info.switchTo}</a></div>
      <div class="small" data-k="note" style="margin-top:6px;color:#e08a6a"></div>
    `;
    const q = (k: string) => root.querySelector(`[data-k="${k}"]`) as HTMLElement;
    this.fps = q("fps");
    this.stats = q("stats");
    this.qstate = q("qstate");
    this.note = q("note");
    this.qButtons = [...root.querySelectorAll<HTMLButtonElement>("button[data-q]")];
    this.fButtons = [...root.querySelectorAll<HTMLButtonElement>("button[data-f]")];
    for (const b of this.qButtons) {
      b.addEventListener("click", () => cb.onQuality(b.dataset.q === "auto" ? "auto" : Number(b.dataset.q)));
    }
    for (const b of this.fButtons) b.addEventListener("click", () => cb.onFighters(Number(b.dataset.f)));
  }

  setQuality(mode: "auto" | "manual", level: number): void {
    for (const b of this.qButtons) {
      const active = mode === "auto" ? b.dataset.q === "auto" : b.dataset.q === String(level);
      b.classList.toggle("active", active);
    }
    this.qstate.textContent = mode === "auto" ? `Auto chose: ${LEVEL_NAMES[level]}` : `Fixed: ${LEVEL_NAMES[level]}`;
  }

  setFighters(count: number): void {
    for (const b of this.fButtons) b.classList.toggle("active", Number(b.dataset.f) === count);
  }

  setNote(text: string): void {
    this.note.textContent = text;
  }

  update(s: HudStats): void {
    this.smoothed = this.smoothed ? this.smoothed * 0.8 + s.fps * 0.2 : s.fps;
    this.fps.textContent = this.smoothed.toFixed(0);
    const ms = this.smoothed > 0 ? (1000 / this.smoothed).toFixed(1) : "--";
    this.stats.textContent = `${ms} ms (CPU ${s.cpuMs.toFixed(1)} ms) · ${s.width}×${s.height} · ${s.drawCalls} draw calls · ${s.particles} particles`;
  }
}
