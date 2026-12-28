/** jsdom draws nothing, so its pictures are there at once and nothing on its pages moves; a test about either puts its own in their place. */
if (typeof Element !== "undefined") {
  if (!("decode" in HTMLImageElement.prototype)) Object.assign(HTMLImageElement.prototype, { decode: () => Promise.resolve() });
  if (!("getAnimations" in Element.prototype)) Object.assign(Element.prototype, { getAnimations: () => [] });
}
