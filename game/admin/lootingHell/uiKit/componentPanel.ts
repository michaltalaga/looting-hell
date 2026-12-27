import { idOf } from "../../editor/json.ts";
import type { PanelView, RecordPanel } from "../../editor/schema.ts";
import type { Picture } from "./picture.ts";
import { sketchOf } from "./sketch.ts";
import { UI_COMPONENTS_ID, uiComponentOf } from "./uiComponents.ts";
import { messageOf } from "../../editor/messageOf.ts";

/** The longer side the plain sketch is shown at, in CSS pixels, and how many of its own pixels go to one, so its thin lines are kept. */
const PREVIEW_SIDE = 240;
const SHARPNESS = 4;

/** A UI component as it is before any warband's look: a plain sketch of its outline and its corners. */
export const UI_COMPONENT_PANEL: RecordPanel = {
  collection: UI_COMPONENTS_ID,
  mount: (host, view) => mountSketch(host, view),
};

function mountSketch(host: HTMLElement, view: PanelView): () => void {
  const document = host.ownerDocument;
  const canvas = document.createElement("canvas");
  canvas.className = "component-sketch";
  canvas.setAttribute("aria-label", "The component without a warband's style");
  const note = document.createElement("figcaption");
  const figure = document.createElement("figure");
  figure.setAttribute("data-testid", "component-sketch");
  figure.append(canvas, note);
  host.append(figure);
  let shown = "";
  const draw = () => {
    const record = view.content().get(view.collection)?.find((candidate) => idOf(candidate) === view.recordId);
    try {
      const component = uiComponentOf(record ?? null);
      const scale = PREVIEW_SIDE / Math.max(component.width, component.height);
      const [width, height] = [Math.round(component.width * scale), Math.round(component.height * scale)];
      const words = JSON.stringify(component);
      if (words === shown) return;
      shown = words;
      paint(canvas, sketchOf(component, width * SHARPNESS, height * SHARPNESS));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      canvas.hidden = false;
      note.textContent = "Without any warband's style";
    } catch (error) {
      shown = "";
      canvas.hidden = true;
      note.textContent = messageOf(error);
    }
  };
  draw();
  const stop = view.onChange(draw);
  return () => {
    stop();
    figure.remove();
  };
}

function paint(canvas: HTMLCanvasElement, picture: Picture): void {
  canvas.width = picture.width;
  canvas.height = picture.height;
  const context = canvas.getContext("2d");
  if (!context) return;
  const image = context.createImageData(picture.width, picture.height);
  image.data.set(picture.pixels);
  context.putImageData(image, 0, 0);
}
