import { NOT_RECORDED, RECORDED } from "../../application/view/recordingChoice";
import type { NamedChoice, OneOf } from "../../application/view/offeredOptions";
import { box, button, dialog, line, link, paragraph, title } from "../ui/pieces";
import type { Surface } from "../ui/surface";
import "./optionsDialog.css";
import "./recordingQuestion.css";

/** Where the site says what is kept of its players. */
const PRIVACY_PAGE = "/privacy";
const TITLE = "May we record how you play?";

/** Asks whether how the player plays may be recorded, over the page. Closed without an answer it has none, and is asked again another time. */
export function askToRecord(page: Surface, recording: OneOf<NamedChoice>): void {
  const answer = ({ id }: NamedChoice) => () => {
    recording.choose(id);
    page.show();
  };
  page.show(
    dialog(
      { name: "options-dialog recording-question", label: TITLE, marks: { testid: "recording-question" }, close: () => page.show() },
      title({}, TITLE),
      paragraph({}, "It shows us where the game confuses or bores. We would see the game's screen and what you click in it, never anything outside this page, your camera or your microphone."),
      paragraph({}, "You can change your mind in the options."),
      box({ name: "recording-answers" }, button("other", { press: answer(NOT_RECORDED) }, line({}, "No, thanks")), button("onward", { press: answer(RECORDED) }, line({}, "Yes, record me"))),
      // Last, so that the keyboard starts at the answers.
      link({ name: "recording-more", to: PRIVACY_PAGE }, "What is kept, and for how long"),
    ),
  );
}
