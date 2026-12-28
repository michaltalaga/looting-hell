import type { PaintTools } from "./sheetDrawing";

/** What the page itself loads and draws pictures with; each is loaded once and then kept, as sheets are drawn again and again. */
export function pageTools(): PaintTools {
  const loaded = new Map<string, Promise<HTMLImageElement>>();
  return {
    makeCanvas: (wide, high) => Object.assign(document.createElement("canvas"), { width: wide, height: high }),
    loadImage(url) {
      const image = loaded.get(url) ?? load(url);
      loaded.set(url, image);
      image.catch(() => loaded.delete(url));
      return image;
    },
  };
}

async function load(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}
