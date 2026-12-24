import type { Scene } from "@babylonjs/core";
import { el } from "../../dom/elements";

/** How long the player waits for everything before being shown what there is, in seconds the view was looked at: a slow connection then fills in the rest. */
const PATIENCE = 12;

/**
 * Keeps a 3D view out of sight until all of it can be drawn, its models loaded and its shaders ready, so that it opens
 * whole instead of filling in piece by piece. Nothing is drawn behind it, as that would only hold up what is loading.
 */
export class Curtain {
  private readonly view: HTMLElement;
  private readonly scene: Scene;
  private readonly notice: HTMLElement;
  private waited = 0;
  private closed = true;

  /** Hides what is in `view` by its class `curtained`, with `words` over it meanwhile. */
  constructor(view: HTMLElement, scene: Scene, words: string) {
    this.view = view;
    this.scene = scene;
    this.notice = el("p", { className: "camp-loading muted camp-curtain" }, words);
    view.classList.add("curtained");
    view.append(this.notice);
  }

  get isClosed(): boolean {
    return this.closed;
  }

  /** Draws the scene, unless it is still waited for, and opens on the first picture with everything in it. `loading`: whether any of its models is still on its way. */
  draw(loading: boolean, seconds: number): void {
    if (!this.closed) {
      this.scene.render();
      return;
    }
    this.waited += seconds;
    const patient = this.waited < PATIENCE;
    if (patient && (loading || !this.scene.isReady())) return;
    this.scene.render();
    // The first drawing makes a few shaders of its own, such as those that finish the picture.
    if (!patient || this.scene.isReady()) this.open();
  }

  private open(): void {
    this.closed = false;
    this.view.classList.remove("curtained");
    this.notice.remove();
  }
}
