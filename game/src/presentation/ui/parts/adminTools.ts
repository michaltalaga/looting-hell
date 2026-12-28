import type { Child, PieceOf } from "../piece";
import { box, icon } from "../pieces";
import "./adminTools.css";

// What only an admin is given, such as the way back to an earlier turn. It is known by the wrench and its dashed frame wherever it
// stands, and it is laid over the screen, never in its layout: with it or without, the game stands as a player sees it.

/** Marks something as an admin's: a button, or a few choices side by side. It stands in `adminTools`. */
export const forAdmin = <Kind extends "part" | "button">(piece: PieceOf<Kind>): PieceOf<Kind> => ({ ...piece, name: `${piece.name ?? ""} admin-tool`, within: [icon("admin"), ...piece.within] });

/** Where an admin's tools stand on a screen: laid over it, so they never take a part of its layout. Where over it is said by the name. */
export const adminTools = (name: string, ...tools: readonly Child[]): PieceOf<"part"> => box({ name: `admin-tools ${name}` }, ...tools);
