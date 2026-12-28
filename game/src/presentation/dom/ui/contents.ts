import type { Child, Piece } from "../../ui/piece";
import { withGold } from "../goldText";
import type { Drawn, DrawnWith, Holder } from "./drawn";

/** What an element holds: pieces and words, each of which stays the same on the page for as long as it is among them. */
export class Contents implements Holder {
  private readonly element: Element;
  private readonly draw: DrawnWith["draw"];
  private there: ReadonlyMap<string, Drawn<Piece | string>> = new Map();
  /** What is out of reach, under something laid over it. */
  private covered: readonly Element[] = [];

  constructor(element: Element, draw: DrawnWith["draw"]) {
    this.element = element;
    this.draw = draw;
  }

  show(children: readonly Child[]): void {
    const now = new Map<string, Drawn<Piece | string>>();
    const met = new Map<string, number>();
    for (const child of children) {
      if (!child) continue;
      const which = whichOf(child);
      const nth = met.get(which) ?? 0;
      met.set(which, nth + 1);
      const id = `${which} ${nth}`;
      const known = this.there.get(id);
      known?.show(child);
      now.set(id, known ?? (typeof child === "string" ? new Words(child) : this.draw(child) as Drawn<Piece | string>));
    }
    const gone = [...this.there].filter(([id]) => !now.has(id)).map(([, drawn]) => drawn);
    const come = [...now].filter(([id]) => !this.there.has(id)).map(([, drawn]) => drawn);
    this.there = now;
    this.arrange();
    this.cover([...now.values()].findLastIndex(({ liesOver }) => liesOver));
    for (const drawn of gone) {
      drawn.leave();
      for (const node of drawn.nodes) node.parentNode?.removeChild(node);
    }
    for (const drawn of come) drawn.arrived?.();
  }

  leave(): void {
    for (const drawn of this.there.values()) drawn.leave();
  }

  /** Puts all that comes before this one, which lies over them, out of reach. */
  private cover(over: number): void {
    const covered = [...this.there.values()].slice(0, Math.max(0, over)).flatMap(({ nodes }) => nodes.filter((node) => node instanceof Element));
    for (const element of this.covered) if (!covered.includes(element)) element.removeAttribute("inert");
    for (const element of covered) element.setAttribute("inert", "");
    this.covered = covered;
  }

  /** Puts all of it in its order, moving nothing that is in its place: what is moved loses the keyboard's focus. What others have put in the element stays where it is. */
  private arrange(): void {
    const nodes = [...this.there.values()].flatMap((drawn) => drawn.nodes);
    const ours = new Set(nodes);
    let next = this.element.firstChild;
    for (const node of nodes) {
      while (next && !ours.has(next)) next = next.nextSibling;
      if (node === next) next = next.nextSibling;
      else this.element.insertBefore(node, next);
    }
  }
}

/** What a piece is known by from one showing to the next: its key, or what it is, by the first of its names. Two of the same are told apart by their order. */
function whichOf(child: Piece | string): string {
  if (typeof child === "string") return "words";
  const is = child.kind === "part" ? child.is : child.kind;
  if (child.key !== undefined) return `${is} by ${child.key}`;
  return `${is} ${firstNameOf(child)}`;
}

const firstNameOf = (piece: Piece): string => ("name" in piece ? piece.name ?? "" : "").split(" ", 1)[0] as string;

/** Words, with the sign of gold in them where they name a sum. */
class Words implements Drawn<Piece | string> {
  nodes: readonly Node[];
  private words: string;

  constructor(words: string) {
    this.words = words;
    this.nodes = nodesOf(words);
  }

  show(words: Piece | string): void {
    if (typeof words !== "string" || words === this.words) return;
    this.words = words;
    const before = this.nodes;
    this.nodes = nodesOf(words);
    const [first] = before;
    for (const node of this.nodes) first?.parentNode?.insertBefore(node, first);
    for (const node of before) node.parentNode?.removeChild(node);
  }

  leave(): void {}
}

const nodesOf = (words: string): readonly Node[] => withGold(words).map((part) => (typeof part === "string" ? document.createTextNode(part) : part));
