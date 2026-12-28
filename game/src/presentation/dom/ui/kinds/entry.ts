import { button } from "../../button";
import { el } from "../../el";
import type { Drawer } from "../drawn";
import { Marked } from "../marked";

/** What is said of it is said of the field it is written in; its name is that of the whole. */
export const drawEntry: Drawer<"entry"> = (piece) => {
  let shown = piece;
  const input = el("input", { attrs: { type: "text" } });
  const enter = button("make", { attrs: { type: "submit" } });
  const form = el("form", {}, input, enter);
  const [marked, whole] = [new Marked(input), new Marked(form)];
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    shown.enter(input.value);
  });
  const show = (now: typeof piece) => {
    // What the player has begun to write stays, until something else is to stand there.
    if (now === piece || now.value !== shown.value) input.value = now.value;
    shown = now;
    whole.say({ name: now.name });
    marked.say({ ...now, name: `${now.name}-field` }, { maxlength: String(now.longest), "data-focus": now.key });
    enter.textContent = now.enters;
  };
  show(piece);
  return { nodes: [form], show, leave: () => undefined };
};
