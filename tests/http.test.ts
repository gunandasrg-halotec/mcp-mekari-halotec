import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { afterAll, beforeAll, expect, it } from "vitest";

import { createHttpServer } from "../src/http.js";

const server = createHttpServer({
  baseUrl: "https://example.invalid",
  clientId: "test",
  clientSecret: "test",
  modules: ["accounts"],
});
let url: URL;

beforeAll(async () => {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address() as AddressInfo;
  url = new URL(`http://127.0.0.1:${port}/mcp`);
});

afterAll(async () => {
  await server[Symbol.asyncDispose]();
});

it("negotiates MCP and lists only enabled tools over HTTP", async () => {
  const client = new Client({ name: "http-test", version: "1.0" });
  try {
    await client.connect(new StreamableHTTPClientTransport(url));
    expect(client.getServerVersion()?.name).toBe("mekari-jurnal-mcp");
    const names = (await client.listTools()).tools.map(({ name }) => name);
    expect(names).toContain("accounts_list");
    expect(names).not.toContain("accounts_create");
    expect(names).not.toContain("sales_invoices_list");
  } finally {
    await client.close();
  }
});

it("rejects cross-origin browser requests", async () => {
  const response = await fetch(url, {
    method: "POST",
    headers: { Origin: "https://example.invalid" },
  });
  expect(response.status).toBe(403);
});
