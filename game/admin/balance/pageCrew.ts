import { threadsFor } from "../../balance/crew/crew.ts";
import { HttpApi } from "../editor/infrastructure/httpApi.ts";
import { BALANCE_PLAYER_API } from "./api.ts";
import { battlesFoughtBy } from "./battlesInBrowser.ts";
import { crewInBrowser, CrewWhenNeeded } from "./browserCrew.ts";

/** Who plays for a page of the simulator: threads of this browser on half of the computer's cores. All of them run one program, loaded once (`balanceWorker.ts` in one file). */
export function pageCrew(): CrewWhenNeeded {
  const server = new HttpApi(BALANCE_PLAYER_API, (url, init) => fetch(url, init));
  return new CrewWhenNeeded(async () => {
    const code = await server.askFor("program", server.url());
    const [program, name] = [URL.createObjectURL(new Blob([code], { type: "text/javascript" })), await battlesFoughtBy(code)];
    return crewInBrowser(() => new Worker(program, { type: "module", name }), threadsFor(navigator.hardwareConcurrency));
  });
}
