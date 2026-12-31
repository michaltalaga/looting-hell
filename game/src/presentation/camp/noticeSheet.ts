import type { NoticeModel, NoticePaper } from "../../application/view/noticeModel";
import { tale } from "../board/missionLines";
import type { PieceOf } from "../ui/piece";
import { line, paragraph } from "../ui/pieces";
import "./noticeSheet.css";
import type { Sheets } from "./relicSheet";

/** A notice at the gate of Hell, close enough to be read: what it demands, and what of that the band has already. */
export function noticeSheet({ id, heading, text, papers }: NoticeModel, sheets: Sheets): PieceOf<"part"> {
  const sheet = sheets.page(heading, tale(text), ...papers.map(paper));
  return { ...sheet, key: `notice ${id}`, marks: { ...sheet.marks, "notice-sheet": id } };
}

const paper = ({ name, isHad }: NoticePaper): PieceOf<"part"> => paragraph({ name: `notice-paper ${isHad ? "had" : "missing"}` }, line({}, name), line({}, isHad ? "in hand" : "missing"));
