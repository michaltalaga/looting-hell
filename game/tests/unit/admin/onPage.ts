/** What a person does on a page, and what they see there, by the words on it. */

/** Waits for what the page has under way with things that answer at once, as a test's own do. */
export const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));

const nameOf = (button: Element) => button.getAttribute("aria-label") ?? button.textContent;

export function buttonNamed(name: string, within: ParentNode = document): HTMLButtonElement {
  const found = [...within.querySelectorAll("button")].find((button) => button.textContent === name || button.getAttribute("aria-label") === name);
  if (!found) throw new Error(`No button ${name}`);
  return found;
}

/** The names of the buttons that are pressed in, of those chosen among. */
export const pressedIn = (within: ParentNode): string[] => [...within.querySelectorAll('button[aria-pressed="true"]')].map(nameOf);

export const pressKey = (element: Element, key: string): boolean => element.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));

export function type(input: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  input.value = value;
  input.dispatchEvent(new Event("input"));
  input.dispatchEvent(new Event("change"));
}

export function pick(select: HTMLSelectElement, value: string): void {
  select.value = value;
  select.dispatchEvent(new Event("change", { bubbles: true }));
}

/** Chooses a file of that name, whatever it holds. */
export function chooseFile(picker: HTMLInputElement, name: string): void {
  Object.defineProperty(picker, "files", { value: [new File(["bytes"], name)], configurable: true });
  picker.dispatchEvent(new Event("change"));
}
