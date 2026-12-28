import { closeButton } from "../ui/parts/closeButton";
import type { PieceOf } from "../ui/piece";
import { aside } from "../ui/pieces";
import type { Place } from "../ui/place";
import "./camp.css";

/** A card laid over a scene, at the side of it, with a way to close it. `place` comes to know where. */
export const cardSlot = (card: PieceOf<"part">, close: () => void, place?: Place): PieceOf<"part"> => ({ ...aside({ name: "camp-card-slot", label: "Chosen" }, card, closeButton(close)), place });
