import { runHttpServer } from "./http.js";
import { runStdioServer } from "./server.js";

const runServer = process.argv.includes("--http") ? runHttpServer : runStdioServer;
runServer().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
