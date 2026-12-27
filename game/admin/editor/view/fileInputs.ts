import type { Path } from "../paths.ts";
import type { FileField } from "../schema.ts";
import { fileName } from "../sourceFiles.ts";
import { button, h } from "./dom.ts";
import { setValue, valueAt } from "./editTarget.ts";
import type { EditTarget } from "./editTarget.ts";
import { messageOf } from "../messageOf.ts";

/**
 * A file: its name, as a picture where the field says so, a way to pick another from the computer,
 * which is kept with the sources at once, and a way to clear it.
 */
export function fileEditor(field: FileField, target: EditTarget, path: Path): HTMLElement {
  const value = valueAt(target, path);
  const current = typeof value === "string" && value ? value : null;
  const files = target.files ?? null;
  const status = h("span", { className: "file-status", attrs: { role: "status" } });
  const picker = filePicker(field, target, path, status);
  const clear = button("Remove", () => {
    setValue(target, path, null);
    target.redraw();
  }, { className: "small", attrs: { "aria-label": `Remove the ${field.label.toLowerCase()} file` } });
  return h(
    "div",
    { className: "file" },
    field.picture && current && files ? h("img", { className: "file-picture", attrs: { src: files.url(current), alt: fileName(current) } }) : null,
    h("span", { className: current ? "file-name" : "file-name none", attrs: { "data-testid": `file-${field.key}` } }, current ? fileName(current) : "None"),
    h("label", { className: "button-like" }, "Choose a file", picker),
    current && clear,
    status,
  );
}

/** Picks a file from the computer, which is kept with the sources at once and goes into the field. */
export function filePicker(field: FileField, target: EditTarget, path: Path, status: HTMLElement): HTMLInputElement {
  const files = target.files ?? null;
  const picker = h("input", { attrs: { type: "file", accept: field.accept.join(","), "aria-label": `Choose the ${field.label.toLowerCase()} file` } });
  picker.disabled = !files;
  picker.addEventListener("change", () => {
    const file = picker.files?.[0];
    if (!file || !files) return;
    status.textContent = "Adding…";
    files.add(target.collectionId, target.recordId, file, file.name).then(
      (kept) => {
        setValue(target, path, kept);
        target.onFileSet?.(path, kept);
        target.redraw();
      },
      (error: unknown) => (status.textContent = `Not added: ${messageOf(error)}`),
    );
  });
  return picker;
}
