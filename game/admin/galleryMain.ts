import { Tooltip } from "../src/presentation/dom/tooltip/tooltip.ts";
import { editorTips } from "./editor/view/editorTips.ts";
import { GALLERY_API } from "./gallery/api.ts";
import { loadCatalogue } from "./gallery/loadCatalogue.ts";
import { GalleryPage } from "./gallery/view/galleryPage.ts";
import "./admin.css";
import "./gallery/gallery.css";

/** The gallery's composition root: the concept art's catalogue, read from the local server, shown as a gallery beside the editor. */
const root = document.getElementById("app");
if (!root) throw new Error("The page has no #app element");
new Tooltip(document, editorTips);

const reading = await loadCatalogue(GALLERY_API, (url) => fetch(url));
if ("problems" in reading) root.textContent = reading.problems.join("\n");
else {
  new GalleryPage(reading.catalogue, {
    title: "Looting Hell: concept art",
    fileUrl: (file) => `${GALLERY_API}/${encodeURIComponent(file)}`,
    links: [{ label: "Content editor", href: "." }],
  }).mount(root);
}
