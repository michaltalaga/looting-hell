import { el } from "./el";
import { goldIcon } from "./paintedIcons";
import "./goldText.css";

/** The currency the icon stands for: a theme that pays in anything else keeps its word. */
const GOLD = "gold";
const AMOUNT = String.raw`[+−-]?\d+`;
/** "200 gold", "+80 gold", "100–160 gold", "−1 to 59 gold", with the dot that parts it from what is told before it. */
const SUM = new RegExp(String.raw`( · )?(?<![\d–])(${AMOUNT}(?:(?:–| to )${AMOUNT})?)( ${GOLD}\b)`, "g");

/**
 * Any text of the game as the player sees it: every sum of gold in it is drawn as the icon and the number. The words stay
 * for whoever has the page read to them, so what is written for the game, by its code or by hand, goes on saying "200 gold".
 */
export function withGold(text: string): (Node | string)[] {
  const parts: (Node | string)[] = [];
  let told = 0;
  for (const { 0: sum, 1: dot = "", 2: amount = "", 3: word = "", index } of text.matchAll(SUM)) {
    if (index > told) parts.push(text.slice(told, index));
    if (dot) parts.push(unseen(dot));
    parts.push(el("span", { className: "gold-sum" }, goldIcon("small"), amount, unseen(word)));
    told = index + sum.length;
  }
  if (told < text.length) parts.push(text.slice(told));
  return parts;
}

/** The amount alone, for what is drawn on a canvas beside the icon; null where the text is no sum of gold, or says more. */
export function goldAmount(text: string): string | null {
  const [sum] = text.matchAll(SUM);
  return sum?.[0] === text ? (sum[2] ?? null) : null;
}

function unseen(words: string): HTMLSpanElement {
  return el("span", { className: "unseen" }, words);
}
