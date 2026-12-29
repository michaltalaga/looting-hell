import type { Unsubscribe } from "../../domain/ports/eventBus";
import type { Box } from "../space/spot";
import { Changes } from "./changes";
import type { Piece } from "./piece";
import type { Dragged, MoreUses, SteeredOver } from "./steering";

/** What there is to be found out about a part of a screen from whatever draws it. */
export interface Seen extends SteeredOver {
  /** Where in the window it is now; null while it takes no room there. */
  box(): Box | null;
  /** Whether the keyboard is at something in it. */
  hasKeys(): boolean;
  /** Lays a piece out right over it, as large as it is, where nobody sees that: whatever is on it then knows how large it comes out. Gives what takes it away again. */
  layUnseen(piece: Piece): () => void;
}

/** What is done by hand over a part, and what ends that while the part is there. */
interface Steered {
  readonly dragged: Dragged;
  readonly more: MoreUses | undefined;
  stop: Unsubscribe | undefined;
}

/** Where a part of a screen came to stand, for whoever has to fill it, to keep clear of it or to be steered over it: the screen gives it to the part (`place`), and whatever draws that says where it is. */
export class Place implements SteeredOver {
  private seen: Seen | null = null;
  private readonly sizes = new Changes();
  private readonly steered = new Set<Steered>();

  /** Whether the part is on its screen now. */
  get isThere(): boolean {
    return this.seen !== null;
  }

  /** Where in the window it is now; null while it isn't there. */
  get box(): Box | null {
    return this.seen?.box() ?? null;
  }

  get hasKeys(): boolean {
    return this.seen?.hasKeys() ?? false;
  }

  /** Lays a piece out right over the part, as large as that is, where nobody sees it, to find out how large things on it come out; gives what takes it away again. Nothing is laid out while the part isn't there. */
  layUnseen(piece: Piece): () => void {
    return this.seen?.layUnseen(piece) ?? (() => undefined);
  }

  /** Calls whenever it is there in another size, until it is told to stop. */
  listen(changed: () => void): Unsubscribe {
    return this.sizes.listen(changed);
  }

  /** Holds whenever the part is there, however often it comes and goes. */
  steer(dragged: Dragged, more?: MoreUses): Unsubscribe {
    const steered: Steered = { dragged, more, stop: this.seen?.steer(dragged, more) };
    this.steered.add(steered);
    return () => {
      steered.stop?.();
      this.steered.delete(steered);
    };
  }

  /** Whatever draws the part is asked about it from now on; null once the part is gone. */
  drawnAs(seen: Seen | null): void {
    this.seen = seen;
    for (const steered of this.steered) {
      steered.stop?.();
      steered.stop = seen?.steer(steered.dragged, steered.more);
    }
  }

  /** Whatever draws the part has it in another size. */
  resized(): void {
    this.sizes.tell();
  }
}
