import { spawn } from "node:child_process";

/** How many of a program's last lines a failure quotes. */
const LINES_QUOTED = 12;

/** Runs a program, telling each line it prints, and fails with its last lines if it ends with an error. */
export function runProcess(command: string, args: readonly string[], env: Readonly<Record<string, string>>, say: (line: string) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"] });
    const last: string[] = [];
    const tell = (line: string) => {
      last.push(line);
      if (last.length > LINES_QUOTED) last.shift();
      say(line);
    };
    for (const stream of [child.stdout, child.stderr]) {
      let pending = "";
      stream.setEncoding("utf8");
      stream.on("data", (chunk: string) => {
        const lines = (pending + chunk).split(/\r?\n/);
        pending = lines.pop() ?? "";
        for (const line of lines) if (line.trim()) tell(line);
      });
      stream.on("end", () => {
        if (pending.trim()) tell(pending);
      });
    }
    child.on("error", (error) => reject(new Error(`${command} couldn't start: ${error.message}`)));
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error([`${command} stopped with code ${code}.`, ...last].join("\n")));
    });
  });
}

export type RunProcess = typeof runProcess;
