/** How a thing is looked at: as good as it has been made, or as it is drawn in pixel art. */
export type Version = "full" | "pixel";

const VERSIONS: readonly { readonly id: Version; readonly label: string }[] = [
  { id: "full", label: "Full quality" },
  { id: "pixel", label: "Pixel art" },
];

/** The version last chosen, one for all 3D views, so it stays from page to page: full quality until the user turns to the other. */
export class VersionChoice {
  private chosen: Version = "full";
  private readonly listeners = new Set<() => void>();

  get current(): Version {
    return this.chosen;
  }

  choose(version: Version): void {
    if (version === this.chosen) return;
    this.chosen = version;
    for (const listener of [...this.listeners]) listener();
  }

  /** Returns what stops it. */
  onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

/** The switch between the versions, for the top of a 3D view of something that has both: two buttons, the one in use pressed. */
export function versionSwitch(document: Document, choice: VersionChoice): { readonly element: HTMLElement; readonly stop: () => void } {
  const element = document.createElement("div");
  element.className = "version-switch";
  element.setAttribute("role", "group");
  element.setAttribute("aria-label", "Version");
  const buttons = VERSIONS.map(({ id, label }) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", () => choice.choose(id));
    return { id, button };
  });
  const mark = () => buttons.forEach(({ id, button }) => button.setAttribute("aria-pressed", String(id === choice.current)));
  mark();
  element.append(...buttons.map(({ button }) => button));
  return { element, stop: choice.onChange(mark) };
}
