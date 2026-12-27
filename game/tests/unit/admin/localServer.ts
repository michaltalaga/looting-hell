import { createServer } from "node:http";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import type { Plugin } from "vite";

type Handler = (request: IncomingMessage, response: ServerResponse) => void;

/** The editor's plugins behind a real HTTP server, each mounted as Vite mounts it: under its API's path, which it strips from the address. */
export async function localServer(plugins: readonly Plugin[]): Promise<{ readonly origin: string; readonly stop: () => void }> {
  const handlers = new Map<string, Handler>();
  for (const plugin of plugins) (plugin.configureServer as (server: unknown) => void)({ middlewares: { use: (prefix: string, handler: Handler) => handlers.set(prefix, handler) } });
  const server = createServer((request, response) => {
    const [prefix = "", handler] = [...handlers].find(([mounted]) => request.url?.startsWith(mounted)) ?? [];
    request.url = request.url?.slice(prefix.length) || "/";
    if (handler) handler(request, response);
    else response.writeHead(404).end();
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { origin: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, stop: () => server.close() };
}
