import { idOf } from "../../editor/json.ts";
import type { PanelView, RecordPanel } from "../../editor/schema.ts";
import { guidePicture } from "./guide.ts";
import type { Picture } from "./picture.ts";
import { aiSize } from "./steps/guideStep.ts";
import { UI_COMPONENTS_ID, uiComponentOf } from "./uiComponents.ts";

/** The longer side the plain sketch is shown at, in CSS pixels. It is drawn at the size AI gets it, whose lines a smaller drawing would lose. */
const PREVIEW_SIDE = 240;

/** A UI component as it is before any warband's style: the plain sketch every warband's piece is drawn over. */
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
      const { width, height } = aiSize(component);
      const words = JSON.stringify(component);
      if (words === shown) return;
      shown = words;
      paint(canvas, guidePicture(component, width, height));
      const scale = PREVIEW_SIDE / Math.max(width, height);
      canvas.style.width = `${Math.round(width * scale)}px`;
      canvas.style.height = `${Math.round(height * scale)}px`;
      canvas.hidden = false;
      note.textContent = "Without a warband's style: each warband's kit draws its own piece over this sketch.";
    } catch (error) {
      shown = "";
      canvas.hidden = true;
      note.textContent = error instanceof Error ? error.message : String(error);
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
