import { Matrix, Vector3 } from "@babylonjs/core";
import type { Camera } from "@babylonjs/core";

/** A button laid over the 3D picture where the thing it stands for is seen. */
interface Laid {
  readonly button: HTMLElement;
  /** The foot of what it covers, or the spot it hangs over. */
  readonly foot: Vector3;
  /** How tall what it covers is, in metres; 0 for a plate that hangs over its spot in its own size. */
  readonly tall: number;
  /** How wide it is, as a share of its height. */
  readonly wide: number;
}

/** A figure is this much of its height wide: arms, and what they hold. */
const WIDE = 0.62;
/** A button for a figure far off is never smaller than this, in pixels. */
const SMALLEST = { width: 22, height: 30 } as const;

/** What turns places into the picture for whoever looks through the camera, whether or not the picture is drawn with it. */
export function lookOf(camera: Camera): Matrix {
  return camera.getViewMatrix().multiply(camera.getProjectionMatrix());
}

/** Finds where things are seen in the camera's picture, in pixels of a view this large; null for what isn't before the viewer. `look` says where the viewer is: where the camera is now (`lookOf`), or anywhere else. */
export function seenBy(camera: Camera, look: Matrix, width: number, height: number): (at: Vector3) => Vector3 | null {
  const viewport = camera.viewport.toGlobal(width, height);
  return (at) => {
    const seen = Vector3.Project(at, Matrix.IdentityReadOnly, look, viewport);
    return seen.z > 0 && seen.z < 1 ? seen : null;
  };
}

/** Keeps buttons over what they stand for as the viewer moves, the nearer ones on top. */
export class Overlay {
  readonly element: HTMLElement;
  private readonly laid = new Map<HTMLElement, Laid>();

  constructor(element: HTMLElement) {
    this.element = element;
  }

  lay(button: HTMLElement, foot: Vector3, tall: number, wide: number = WIDE): void {
    if (!this.laid.has(button)) this.element.append(button);
    this.laid.set(button, { button, foot, tall, wide });
  }

  take(button: HTMLElement): void {
    this.laid.delete(button);
    button.remove();
  }

  /** Lays every button where its thing is now seen, in the size it is seen in. */
  arrange(camera: Camera, width: number, height: number): void {
    const seen = seenBy(camera, lookOf(camera), width, height);
    for (const { button, foot, tall, wide } of this.laid.values()) {
      const at = seen(foot);
      button.style.display = at ? "" : "none";
      if (!at) continue;
      if (tall > 0) {
        const high = Math.max(SMALLEST.height, at.y - (seen(foot.add(new Vector3(0, tall, 0)))?.y ?? at.y));
        button.style.height = `${high.toFixed(1)}px`;
        button.style.width = `${Math.max(SMALLEST.width, high * wide).toFixed(1)}px`;
      }
      button.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px) translate(-50%, -100%)`;
      button.style.zIndex = String(Math.round(1000 - Vector3.Distance(foot, camera.globalPosition)));
    }
  }
}
