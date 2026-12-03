import http from "node:http";
import { env } from "./src/common/config/env.js";
import { connectTemporalClient } from "./src/common/config/temporal.js";
import { createApp } from "./src/app.js";
import { createHotelSearchService } from "./src/modules/hotel-search/hotel-search.service.js";

const start = async () => {
  // Connect before binding the port: fail fast rather than accept searches we can't run.
  const temporal = await connectTemporalClient();

  const app = createApp({
    hotelSearch: createHotelSearchService({ client: temporal, taskQueue: env.TEMPORAL_TASK_QUEUE }),
    frontendOrigin: env.FRONTEND_ORIGIN,
    mockSuppliersEnabled: env.MOCK_SUPPLIERS_ENABLED,
  });

  const server = http.createServer(app);
  server.listen(env.PORT, () => {
    console.log(`Hotel search API on http://localhost:${env.PORT} [${env.NODE_ENV}]`);
    if (env.MOCK_SUPPLIERS_ENABLED) console.log(`Mock suppliers on http://localhost:${env.PORT}/supplierA and /supplierB`);
  });

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`${signal} received: closing API`);
    server.close();
    await temporal.connection.close().catch(() => {});
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
};

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled promise rejection:", reason);
});
process.on("uncaughtException", (err) => {
  console.error("Uncaught exception:", err);
  process.exit(1);
});

start().catch((err) => {
  console.error("Failed to start API (is Temporal running on TEMPORAL_ADDRESS?)", err);
  process.exit(1);
});
