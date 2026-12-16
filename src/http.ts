import { once } from "node:events";
import { createServer } from "node:http";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";

import { loadMekariConfig } from "./config.js";
import { createMekariMcpServer } from "./server.js";

function allowedHosts(): string[] {
  return (process.env.MCP_ALLOWED_HOSTS ?? "")
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);
}

export function createHttpServer(config = loadMekariConfig()) {
  return createServer(async (req, res) => {
    const { host, origin } = req.headers;
    const port = req.socket.localPort;
    const validHost = ["localhost", "127.0.0.1"].some(
      (name) => host === `${name}:${port}` || (port === 80 && host === name),
    );
    // Public hostnames served through a reverse proxy (comma-separated, no port).
    const proxiedHost = host !== undefined && allowedHosts().includes(host);
    const validOrigin =
      origin === undefined ||
      origin === `http://${host}` ||
      (proxiedHost && origin === `https://${host}`);
    if (!(validHost || proxiedHost) || !validOrigin) {
      res.writeHead(403).end();
      return;
    }
    if (req.url?.split("?")[0] !== "/mcp") {
      res.writeHead(404).end();
      return;
    }
    if (req.method !== "POST") {
      res.writeHead(405, { Allow: "POST" }).end();
      return;
    }

    try {
      const server = createMekariMcpServer(config);
      const transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
        enableJsonResponse: true,
      });
      res.once("close", () => { void server.close(); });
      await server.connect(transport);
      await transport.handleRequest(req, res);
    } catch {
      if (!res.headersSent) res.writeHead(500);
      res.end();
    }
  });
}

export async function runHttpServer(): Promise<void> {
  const port = Number(process.env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer from 1 to 65535");
  }
  // Loopback by default; containers set HOST=0.0.0.0 and stay unpublished.
  const host = process.env.HOST ?? "127.0.0.1";
  const server = createHttpServer();
  server.listen(port, host);
  await once(server, "listening");
  console.error(`MCP listening on http://${host}:${port}/mcp`);
}
