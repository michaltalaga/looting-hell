import { Changes } from "../changes";
import type { PieceOf, PointedBy } from "../piece";
import { box, live } from "../pieces";

/** What is laid over somebody or something in a picture, as it is now. */
export interface TagNow {
  /** What is read and clicked. */
  readonly tag: PieceOf<"button">;
  /** What holds of the thing itself, as names: `unlit` where it doesn't light up, `selected` where it is picked. */
  readonly thing?: string;
}

/** What is laid over somebody or something in a picture: a tag to be read and clicked, and what covers the thing itself in its own outline. The two stand for one thing: they light up together while either is pointed at, and a click on either does the same. */
export class TagOver {
  readonly tag: PieceOf<"live">;
  /** Covers the thing; a keyboard and a screen reader have its tag. */
  readonly covering: PieceOf<"live">;
  private readonly now: () => TagNow;
  private readonly pointedAt: (isPointedAt: boolean) => void;
  private readonly changes = new Changes();
  private readonly by = new Set<PointedBy>();

  /**
   * @param name What the thing is called among those that are covered.
   * @param now What there is of it, asked again after each change.
   * @param pointedAt Told as the mouse comes over it and as it leaves.
   */
  constructor(name: string, now: () => TagNow, pointedAt: (isPointedAt: boolean) => void = () => undefined) {
    this.now = now;
    this.pointedAt = pointedAt;
    this.tag = live(this.changes.listen, () => {
      const { tag } = now();
      return { ...tag, name: this.named(tag.name), point: this.point };
    });
    this.covering = live(this.changes.listen, () => {
      const { thing } = now();
      return { ...box({ name: this.named("covering", thing), unread: true, marks: { covers: name } }), press: () => this.press(), point: this.point };
    });
  }

  /** Whether the player points at it, or has come to it by the keyboard. */
  get isPointed(): boolean {
    return this.by.size > 0;
  }

  /** Something of it is another than it was. */
  changed(): void {
    this.changes.tell();
  }

  /** The mouse points at nothing any more, wherever it is. */
  letGo(): void {
    if (this.by.delete("mouse")) this.changed();
  }

  private press(): void {
    const { tag } = this.now();
    if (tag.enabled !== false) tag.press({ shift: false });
  }

  private readonly point = (isPointedAt: boolean, by: PointedBy): void => {
    if (this.by.has(by) === isPointedAt) return;
    if (isPointedAt) this.by.add(by);
    else this.by.delete(by);
    if (by !== "mouse") return;
    this.changed();
    this.pointedAt(isPointedAt);
  };

  private named(...names: readonly (string | undefined)[]): string {
    return [...names, this.by.has("mouse") && "pointed"].filter(Boolean).join(" ");
  }
}
