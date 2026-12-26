import { Matrix, Vector3 } from "@babylonjs/core";
import type { Camera } from "@babylonjs/core";
import { el } from "../../dom/elements";
import { shareOf } from "../road/campView";
import { outlineOf } from "./outline";

/** A button laid over the 3D picture where the thing it stands for is seen. */
interface Laid {
  readonly button: HTMLElement;
  /** The foot of what it covers, or the spot it hangs over. */
  readonly foot: Vector3;
  /** How tall what it covers is, in metres; 0 for a plate that hangs over its spot in its own size. */
  readonly tall: number;
  /** How wide it is, as a share of its height. */
  readonly wide: number;
  /** For a sign, which way it points; it is shown only while what it stands for is off that side. */
  readonly sign: SignSide | null;
}

/** The edge of the picture from which a sign points the way to something off that side. */
export type SignSide = "left" | "right";

/** An element that covers all of a thing in the picture, whatever its shape. */
interface Covering {
  readonly element: HTMLElement;
  /** The points of the thing furthest out. */
  readonly points: readonly Vector3[];
  readonly middle: Vector3;
}

/** A figure is this much of its height wide: arms, and what they hold. */
const WIDE = 0.62;
/** A button for a figure far off is never smaller than this, in pixels. */
const SMALLEST = { width: 22, height: 30 } as const;
/** A sign at the picture's edge hangs this far down it, as a share of its height: over the bare ground nearest the viewer, clear of the buildings. */
const SIGNS_DOWN = 0.9;
/** Nothing is so wide that any of it is in the picture while its middle is this far off its side, as a share of the picture's width. */
const FAR_OFF = 1;
/** What is pointed at is lit with all of its light from the first of these on, in metres, and with no less than this share of it from the second: a strong light would hide what the viewer went up to see. */
const LIT = { far: 12, near: 5, least: 0.25 } as const;
/** Of two things of a kind the nearer one is on top: from this, their distance from the viewer is taken, in metres. A sign at the picture's edge lies over every button. */
const ON_TOP = { signs: 1500, buttons: 1000, coverings: 500 } as const;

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

/** Keeps buttons over what they stand for, and what covers a whole thing over it, as the viewer moves, the nearer ones on top. */
export class Overlay {
  readonly element: HTMLElement;
  /** All that covers a thing, under every button and drawn as one: where two things are lit, one before the other, the light is no stronger. */
  private readonly group = el("div", { className: "camp-coverings" });
  private readonly laid = new Map<HTMLElement, Laid>();
  private readonly coverings = new Map<HTMLElement, Covering>();

  constructor(element: HTMLElement) {
    this.element = element;
    element.append(this.group);
  }

  /** Lights up everything that lights up when it is pointed at, or leaves off. */
  lightAll(isLit: boolean): void {
    this.element.classList.toggle("all-lit", isLit);
  }

  lay(button: HTMLElement, foot: Vector3, tall: number, wide: number = WIDE): void {
    if (!this.laid.has(button)) this.element.append(button);
    this.laid.set(button, { button, foot, tall, wide, sign: null });
  }

  /** Hangs a sign at an edge of the picture, which points the way to a place while that is off that side; the page's style says how far from the edge. */
  point(button: HTMLElement, foot: Vector3, sign: SignSide): void {
    this.lay(button, foot, 0);
    button.dataset["edge"] = sign;
    this.laid.set(button, { button, foot, tall: 0, wide: WIDE, sign });
  }

  /** Has an element cover all of a thing in the picture, under every button. It is as large as the thing is seen; the page's style cuts it to the thing's own outline, `--outline`. */
  cover(element: HTMLElement, points: readonly Vector3[]): void {
    if (!this.coverings.has(element)) this.group.append(element);
    if (this.coverings.get(element)?.points === points) return;
    const middle = points.reduce((sum, point) => sum.add(point), Vector3.Zero()).scale(1 / Math.max(1, points.length));
    this.coverings.set(element, { element, points, middle });
  }

  take(element: HTMLElement): void {
    this.laid.delete(element);
    this.coverings.delete(element);
    element.remove();
  }

  /** Lays every button where its thing is now seen, in the size it is seen in. */
  arrange(camera: Camera, width: number, height: number): void {
    const seen = seenBy(camera, lookOf(camera), width, height);
    for (const { button, foot, tall, wide, sign } of this.laid.values()) {
      const at = seen(foot);
      if (sign) {
        this.hang(button, sign, at, width, height);
        continue;
      }
      button.style.display = at ? "" : "none";
      if (!at) continue;
      if (tall > 0) {
        const high = at.y - (seen(foot.add(new Vector3(0, tall, 0)))?.y ?? at.y);
        button.style.height = `${Math.max(SMALLEST.height, high).toFixed(1)}px`;
        button.style.width = `${Math.max(SMALLEST.width, high * wide).toFixed(1)}px`;
      }
      button.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px) translate(-50%, -100%)`;
      button.style.zIndex = layerOf(ON_TOP.buttons, foot, camera);
    }
    for (const { element, points, middle } of this.coverings.values()) {
      const at = seen(middle);
      const isFarOff = at !== null && (at.x < -FAR_OFF * width || at.x > (1 + FAR_OFF) * width);
      const outline = isFarOff ? [] : outlineOf(points.flatMap((point) => seen(point) ?? []));
      element.style.display = outline.length > 2 ? "" : "none";
      if (outline.length < 3) continue;
      const [left, top] = [Math.min(...outline.map(({ x }) => x)), Math.min(...outline.map(({ y }) => y))];
      element.style.width = `${(Math.max(...outline.map(({ x }) => x)) - left).toFixed(1)}px`;
      element.style.height = `${(Math.max(...outline.map(({ y }) => y)) - top).toFixed(1)}px`;
      element.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
      element.style.setProperty("--outline", `polygon(${outline.map(({ x, y }) => `${(x - left).toFixed(1)}px ${(y - top).toFixed(1)}px`).join(", ")})`);
      element.style.setProperty("--light", lightAt(Vector3.Distance(middle, camera.globalPosition)).toFixed(2));
      element.style.zIndex = layerOf(ON_TOP.coverings, middle, camera);
    }
  }

  private hang(sign: HTMLElement, side: SignSide, at: Vector3 | null, width: number, height: number): void {
    const beyond = at !== null && (side === "left" ? at.x < 0 : at.x > width);
    sign.style.display = beyond ? "" : "none";
    sign.style.zIndex = String(ON_TOP.signs);
    sign.style.transform = `translateY(${(SIGNS_DOWN * height).toFixed(1)}px)`;
  }
}

/** How strong the light on a thing so far off is, as a share of the strongest. */
function lightAt(away: number): number {
  return LIT.least + (1 - LIT.least) * shareOf(away, LIT.near, LIT.far);
}

function layerOf(onTop: number, at: Vector3, camera: Camera): string {
  return String(Math.round(onTop - Vector3.Distance(at, camera.globalPosition)));
}
