/** Asks for the next frame to be drawn: the browser's requestAnimationFrame, or a test's hand-cranked one. */
export interface FrameClock {
  next(callback: (timeMs: number) => void): void;
}

export interface FieldSize {
  readonly w: number;
  readonly h: number;
}

/** How one kind of particle is born, moves and is drawn. A style gives these; the field runs them. */
export interface ParticleRules<P> {
  /** How many particles float at all times. */
  readonly count: number;
  /** A new particle; `first` is true while the field fills at the start, so particles can start anywhere. */
  spawn(size: FieldSize, first: boolean): P;
  /** Moves a particle on by dt seconds; false when it is spent. */
  step(particle: P, dt: number, size: FieldSize): boolean;
  draw(context: CanvasRenderingContext2D, particle: P): void;
}

/** A frame longer than this (a hidden tab, a stall) moves particles only this far, so they don't jump. */
const MAX_STEP_S = 0.05;
/** Sharper than this costs more than it shows. */
const MAX_PIXEL_RATIO = 2;

/**
 * Particles drawn on a full-screen canvas: a steady crowd that is reborn as it is spent, plus one-off bursts.
 * When the player asks for less motion, the field is drawn once, standing still.
 */
export class ParticleField<P> {
  private readonly canvas: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D | null;
  private readonly rules: ParticleRules<P>;
  private readonly frames: FrameClock;
  private readonly still: boolean;
  private readonly crowd: P[] = [];
  private readonly bursts: P[] = [];
  private size: FieldSize = { w: 0, h: 0 };
  private last: number | null = null;
  private stopped = false;

  constructor(canvas: HTMLCanvasElement, rules: ParticleRules<P>, frames: FrameClock, still: boolean) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d");
    this.rules = rules;
    this.frames = frames;
    this.still = still;
    this.fit();
    for (let i = 0; i < rules.count; i++) this.crowd.push(rules.spawn(this.size, true));
    if (still) this.paint(0);
    else this.frames.next((time) => this.frame(time));
  }

  /** Adds particles that are dropped once spent. Nothing moves when the player asks for less motion. */
  burst(particles: readonly P[]): void {
    if (!this.still) this.bursts.push(...particles);
  }

  /** Matches the canvas to its size on screen. */
  fit(): void {
    const view = this.canvas.ownerDocument.defaultView;
    const ratio = Math.min(view?.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    this.size = { w: this.canvas.clientWidth || view?.innerWidth || 0, h: this.canvas.clientHeight || view?.innerHeight || 0 };
    this.canvas.width = Math.round(this.size.w * ratio);
    this.canvas.height = Math.round(this.size.h * ratio);
    this.context?.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (this.still) this.paint(0);
  }

  stop(): void {
    this.stopped = true;
  }

  get particleCount(): number {
    return this.crowd.length + this.bursts.length;
  }

  private frame(time: number): void {
    if (this.stopped) return;
    const dt = this.last === null ? 0 : Math.min((time - this.last) / 1000, MAX_STEP_S);
    this.last = time;
    this.paint(dt);
    this.frames.next((next) => this.frame(next));
  }

  private paint(dt: number): void {
    if (dt > 0) this.advance(dt);
    const context = this.context;
    if (!context) return;
    context.clearRect(0, 0, this.size.w, this.size.h);
    for (const particle of this.crowd) this.rules.draw(context, particle);
    for (const particle of this.bursts) this.rules.draw(context, particle);
  }

  private advance(dt: number): void {
    this.crowd.forEach((particle, i) => {
      if (!this.rules.step(particle, dt, this.size)) this.crowd[i] = this.rules.spawn(this.size, false);
    });
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      if (!this.rules.step(this.bursts[i] as P, dt, this.size)) this.bursts.splice(i, 1);
    }
  }
}
