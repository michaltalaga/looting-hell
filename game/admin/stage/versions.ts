import type { StageLookFactory } from "./stageLook.ts";

/** A version things are looked at in. */
export interface Version {
  readonly id: string;
  readonly label: string;
  /** Whether it shows what was made for pixel art, where a thing has it: otherwise the best there is. */
  readonly pixelArt: boolean;
  /** How a 3D view draws in it. */
  readonly look: StageLookFactory;
}

/** The versions there are, the one shown at first in front, and the one last chosen: one choice for all 3D views, so it stays from page to page. */
export class VersionChoice {
  readonly versions: readonly [Version, ...Version[]];
  private chosen: Version;
  private readonly listeners = new Set<() => void>();

  constructor(versions: readonly [Version, ...Version[]]) {
    this.versions = versions;
    this.chosen = versions[0];
  }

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

/** The switch between the versions, for the top of a 3D view of something that has them all: a button for each, the one in use pressed. */
export function versionSwitch(document: Document, choice: VersionChoice): { readonly element: HTMLElement; readonly stop: () => void } {
  const element = document.createElement("div");
  element.className = "version-switch";
  element.setAttribute("role", "group");
  element.setAttribute("aria-label", "Version");
  const buttons = choice.versions.map((version) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = version.label;
    button.addEventListener("click", () => choice.choose(version));
    return { version, button };
  });
  const mark = () => buttons.forEach(({ version, button }) => button.setAttribute("aria-pressed", String(version === choice.current)));
  mark();
  element.append(...buttons.map(({ button }) => button));
  return { element, stop: choice.onChange(mark) };
}
