import type { Unsubscribe } from "../../domain/ports/eventBus";
import type { Box } from "../space/spot";
import { Changes } from "./changes";

/** What there is to be found out about a part of a screen from whatever draws it. */
export interface Seen {
  /** Where in the window it is now; null while it takes no room there. */
  box(): Box | null;
  /** Whether the keyboard is at something in it. */
  hasKeys(): boolean;
}

/** Where a part of a screen came to stand, for whoever has to fill it or to keep clear of it: the screen gives it to the part (`place`), and whatever draws that says where it is. */
export class Place {
  private seen: Seen | null = null;
  private readonly sizes = new Changes();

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

  /** Calls whenever it is there in another size, until it is told to stop. */
  listen(changed: () => void): Unsubscribe {
    return this.sizes.listen(changed);
  }

  /** Whatever draws the part is asked about it from now on; null once the part is gone. */
  drawnAs(seen: Seen | null): void {
    this.seen = seen;
  }

  /** Whatever draws the part has it in another size. */
  resized(): void {
    this.sizes.tell();
  }
}
