import type { Drawer } from "../drawn";

export const drawLive: Drawer<"live"> = (piece, { draw }) => {
  let shown = piece;
  const drawn = draw(piece.now());
  const again = () => drawn.show(shown.now());
  let stopListening = piece.listen(again);
  return {
    get nodes() {
      return drawn.nodes;
    },
    show(now) {
      stopListening();
      shown = now;
      again();
      stopListening = now.listen(again);
    },
    arrived: () => drawn.arrived?.(),
    leave() {
      stopListening();
      drawn.leave();
    },
  };
};
