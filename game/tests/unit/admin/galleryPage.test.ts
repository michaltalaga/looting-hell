// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Catalogue } from "../../../admin/gallery/catalogue.ts";
import { GalleryPage } from "../../../admin/gallery/view/galleryPage.ts";

const picture = (file: string, kind: string) => ({ file, title: `Title of ${file}`, artist: "An artist", made: "1500", kind, source: `https://example.org/${file}`, licence: "Public domain" });
const CATALOGUE: Catalogue = {
  kinds: [
    { id: "scene", label: "Scenes" },
    { id: "character", label: "Characters" },
  ],
  pictures: [picture("hell.jpg", "scene"), picture("meg.jpg", "character"), picture("judgment.jpg", "scene"), picture("devil.jpg", "character")],
};

let root: HTMLElement;
let page: GalleryPage;
let unmount: () => void;

beforeEach(() => {
  root = document.createElement("div");
  document.body.append(root);
  page = new GalleryPage(CATALOGUE, { title: "Concept art", fileUrl: (file) => `/files/${file}`, links: [{ label: "Editor", href: "/" }] });
  unmount = page.mount(root);
});

afterEach(() => {
  unmount();
  root.remove();
});

const tiles = () => [...root.querySelectorAll<HTMLButtonElement>("button.tile")].map((tile) => tile.dataset["file"]);
const kindButton = (kind: string) => root.querySelector<HTMLButtonElement>(`button.kind[data-kind="${kind}"]`);
const viewer = () => root.querySelector<HTMLElement>(".viewer");
const shownFile = () => viewer()?.querySelector("img")?.getAttribute("src");
const viewerButton = (label: string) => [...(viewer()?.querySelectorAll("button") ?? [])].find((button) => button.textContent === label);
const press = (key: string) => document.dispatchEvent(new KeyboardEvent("keydown", { key, cancelable: true }));

describe("the gallery page", () => {
  it("shows every picture as a tile, read from where the page says, and links to the tool's other pages", () => {
    expect(tiles()).toEqual(["hell.jpg", "meg.jpg", "judgment.jpg", "devil.jpg"]);
    expect(root.querySelector("button.tile img")?.getAttribute("src")).toBe("/files/hell.jpg");
    expect(root.querySelector(".bar nav a")?.getAttribute("href")).toBe("/");
    expect(viewer()?.hidden).toBe(true);
  });

  it("narrows the tiles to one kind, and back to all", () => {
    kindButton("character")?.click();
    expect(tiles()).toEqual(["meg.jpg", "devil.jpg"]);
    expect(kindButton("character")?.getAttribute("aria-pressed")).toBe("true");
    expect(kindButton("all")?.getAttribute("aria-pressed")).toBe("false");
    kindButton("all")?.click();
    expect(tiles()).toHaveLength(4);
  });

  it("opens a picture in the viewer, and steps through those shown, round from the last to the first", () => {
    kindButton("scene")?.click();
    root.querySelector<HTMLButtonElement>('button.tile[data-file="judgment.jpg"]')?.click();
    expect(viewer()?.hidden).toBe(false);
    expect(shownFile()).toBe("/files/judgment.jpg");
    expect(viewer()?.querySelector("a")?.getAttribute("href")).toBe("https://example.org/judgment.jpg");
    viewerButton("Next")?.click();
    expect(shownFile()).toBe("/files/hell.jpg");
    viewerButton("Previous")?.click();
    expect(shownFile()).toBe("/files/judgment.jpg");
    viewerButton("Close")?.click();
    expect(viewer()?.hidden).toBe(true);
  });

  it("steps with the arrow keys and closes with Escape, and leaves keys alone while it is closed", () => {
    expect(press("ArrowRight")).toBe(true);
    root.querySelector<HTMLButtonElement>("button.tile")?.click();
    expect(press("ArrowRight")).toBe(false);
    expect(shownFile()).toBe("/files/meg.jpg");
    press("ArrowLeft");
    press("ArrowLeft");
    expect(shownFile()).toBe("/files/devil.jpg");
    expect(press("a")).toBe(true);
    press("Escape");
    expect(viewer()?.hidden).toBe(true);
  });

  it("shows a picture at its own size, and fits it to the window again, from the button or a click on it", () => {
    root.querySelector<HTMLButtonElement>("button.tile")?.click();
    const frame = () => viewer()?.querySelector(".viewer-frame");
    viewerButton("Actual size")?.click();
    expect(frame()?.classList.contains("actual-size")).toBe(true);
    viewer()?.querySelector("img")?.click();
    expect(frame()?.classList.contains("actual-size")).toBe(false);
    viewerButton("Actual size")?.click();
    viewerButton("Next")?.click();
    expect(frame()?.classList.contains("actual-size")).toBe(false);
  });

  it("closes the viewer when the kind changes, and opens nothing in a kind with no pictures", () => {
    root.querySelector<HTMLButtonElement>("button.tile")?.click();
    page.show("character");
    expect(viewer()?.hidden).toBe(true);
    const empty = new GalleryPage({ kinds: CATALOGUE.kinds, pictures: [] }, { title: "Empty", fileUrl: (file) => file, links: [] });
    const host = document.createElement("div");
    const stop = empty.mount(host);
    empty.view(0);
    expect(host.querySelector<HTMLElement>(".viewer")?.hidden).toBe(true);
    expect(host.querySelector(".bar nav")).toBeNull();
    stop();
  });

  it("stops listening to keys once unmounted", () => {
    root.querySelector<HTMLButtonElement>("button.tile")?.click();
    unmount();
    unmount = () => undefined;
    press("ArrowRight");
    expect(shownFile()).toBe("/files/hell.jpg");
  });
});
