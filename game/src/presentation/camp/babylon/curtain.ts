import { el } from "../../dom/elements";

/** How long the player waits for everything before being shown what there is, in seconds the view was looked at: a slow connection then fills in the rest. */
const PATIENCE = 12;

/** What a curtain hides until all of it can be drawn. */
export interface Curtained {
  /** Whether any of its models is still on its way. */
  readonly loading: boolean;
  /** Whether everything else needed to draw it, such as its shaders, is ready; asking has them made, for things as they are now. */
  isReady(): boolean;
  draw(): void;
}

/**
 * Keeps a 3D view out of sight until all of it can be drawn, its models loaded and its shaders ready, so that it opens
 * whole instead of filling in piece by piece. Nothing is drawn behind it, as that would only hold up what is loading.
 */
export class Curtain {
  private readonly view: HTMLElement;
  private readonly notice: HTMLElement;
  private waited = 0;
  private closed = true;

  /** Hides what is in `view` by its class `curtained`, with `words` over it meanwhile. */
  constructor(view: HTMLElement, words: string) {
    this.view = view;
    this.notice = el("p", { className: "camp-loading muted camp-curtain" }, words);
    view.classList.add("curtained");
    view.append(this.notice);
  }

  get isClosed(): boolean {
    return this.closed;
  }

  /** Draws what is behind it, unless that is still waited for, and opens on the first picture with everything in it. */
  draw(behind: Curtained, seconds: number): void {
    if (!this.closed) {
      behind.draw();
      return;
    }
    this.waited += seconds;
    const patient = this.waited < PATIENCE;
    // Asked only once every model is there: shaders made before then would be made again, for the shadows those cast.
    if (patient && (behind.loading || !behind.isReady())) return;
    behind.draw();
    // The first drawing makes a few shaders of its own, such as those that finish the picture.
    if (!patient || behind.isReady()) this.open();
  }

  private open(): void {
    this.closed = false;
    this.view.classList.remove("curtained");
    this.notice.remove();
  }
}
