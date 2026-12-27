import { spawn } from "node:child_process";

/** How many of a program's last lines a failure quotes. */
const LINES_QUOTED = 12;
/** A program that has printed nothing for this long hangs, as none is silent for nearly as long: what waits for its turn after it would wait for good. */
const SILENT_MS = 30 * 60_000;
const MINUTE_MS = 60_000;

/** Runs a program, telling each line it prints, and fails with its last lines if it ends with an error or hangs. It never outlives this process. */
export function runProcess(command: string, args: readonly string[], env: Readonly<Record<string, string>>, say: (line: string) => void, silentMs = SILENT_MS): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"] });
    const last: string[] = [];
    const failed = (why: string) => reject(new Error([why, ...last].join("\n")));
    const stop = () => void child.kill("SIGKILL");
    process.once("exit", stop);
    const hangs = setTimeout(() => {
      stop();
      failed(`${command} was stopped, as it had printed nothing for ${Math.round(silentMs / MINUTE_MS)} minutes.`);
    }, silentMs);
    const ended = () => {
      clearTimeout(hangs);
      process.off("exit", stop);
    };
    const tell = (line: string) => {
      last.push(line);
      if (last.length > LINES_QUOTED) last.shift();
      say(line);
    };
    for (const stream of [child.stdout, child.stderr]) {
      let pending = "";
      stream.setEncoding("utf8");
      stream.on("data", (chunk: string) => {
        hangs.refresh();
        const lines = (pending + chunk).split(/\r?\n/);
        pending = lines.pop() ?? "";
        for (const line of lines) if (line.trim()) tell(line);
      });
      stream.on("end", () => {
        if (pending.trim()) tell(pending);
      });
    }
    child.on("error", (error) => {
      ended();
      reject(new Error(`${command} couldn't start: ${error.message}`));
    });
    child.on("close", (code) => {
      ended();
      if (code === 0) resolve();
      else failed(`${command} stopped with code ${code}.`);
    });
  });
}

export type RunProcess = typeof runProcess;
