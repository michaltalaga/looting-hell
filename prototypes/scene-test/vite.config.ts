import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const here = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  server: { port: 5173, strictPort: true },
  // Babylon is one large chunk (about 1.6 MB gzipped); fine for a prototype.
  build: { chunkSizeWarningLimit: 9000 },
  plugins: [
    {
      // Dev-only: the page can POST a PNG data URL to /__screenshot?name=x and it lands in .screenshots/x.png.
      name: "save-screenshot",
      apply: "serve",
      configureServer(server) {
        server.middlewares.use("/__screenshot", (req, res) => {
          if (req.method !== "POST") {
            res.statusCode = 405;
            res.end();
            return;
          }
          const url = new URL(req.url ?? "", "http://localhost");
          const name = (url.searchParams.get("name") ?? "shot").replace(/[^a-z0-9_-]/gi, "_");
          const chunks: Buffer[] = [];
          req.on("data", (c: Buffer) => chunks.push(c));
          req.on("end", () => {
            const b64 = Buffer.concat(chunks).toString().replace(/^data:image\/\w+;base64,/, "");
            const dir = join(here, ".screenshots");
            mkdirSync(dir, { recursive: true });
            const file = join(dir, `${name}.png`);
            writeFileSync(file, Buffer.from(b64, "base64"));
            res.setHeader("content-type", "application/json");
            res.end(JSON.stringify({ file }));
          });
        });
      },
    },
  ],
});
