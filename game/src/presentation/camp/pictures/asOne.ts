import type { PictureRoom } from "../../ui/piece";
import type { CampPictures } from "../campScene";
import { picturesThrough } from "./picturesThrough";

/** Pictures that come together, once all of those asked for are there, never one after another: those of one card, or of one band. A place that is gone, or can't be seen, keeps nobody waiting. */
export function asOne(from: CampPictures): CampPictures {
  const coming = new Set<PictureRoom>();
  const held: (() => void)[] = [];
  const handOnIfAllCame = () => {
    if ([...coming].some((room) => room.isWanted() && room.sizeNow() !== null)) return;
    for (const handOn of held.splice(0)) handOn();
  };
  return picturesThrough(from, async (room, ask) => {
    coming.add(room);
    try {
      return await ask(room);
    } finally {
      coming.delete(room);
      await new Promise<void>((resolve) => {
        held.push(resolve);
        handOnIfAllCame();
      });
    }
  });
}
