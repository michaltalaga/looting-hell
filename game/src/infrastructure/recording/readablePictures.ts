type GetContext = (this: HTMLCanvasElement, kind: string, settings?: object) => unknown;

/** The kinds of picture drawn by the graphics card, which forgets each as soon as it is shown. */
const DRAWN_BY_THE_CARD = /^(experimental-)?webgl2?$/;

/**
 * Has every 3D picture begun from now on stay readable once it is shown, or all that is recorded of it is black. What draws
 * needn't know. Costs the graphics card a copy of each picture, so it is asked for only where somebody is recorded.
 */
export function keepPicturesReadable(canvas: { getContext: unknown }): void {
  const getContext = canvas.getContext as GetContext;
  canvas.getContext = function(this: HTMLCanvasElement, kind: string, settings?: object) {
    return DRAWN_BY_THE_CARD.test(kind) ? getContext.call(this, kind, { ...settings, preserveDrawingBuffer: true }) : getContext.call(this, kind, settings);
  };
}
