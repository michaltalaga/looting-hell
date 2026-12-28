import { closeButton } from "../ui/parts/closeButton";
import type { PieceOf } from "../ui/piece";
import { aside } from "../ui/pieces";
import "./camp.css";

/** A card laid over a scene, at the side of it, with a way to close it. */
export const cardSlot = (card: PieceOf<"part">, close: () => void): PieceOf<"part"> => aside({ name: "camp-card-slot", label: "Chosen" }, card, closeButton(close));
