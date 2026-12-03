import { NativeConnection, Worker } from "@temporalio/worker";
import { env } from "./src/common/config/env.js";
import { createHttpSupplierClient } from "./src/modules/suppliers/http-supplier-client.js";
import { createSupplierActivities, type SupplierClients } from "./src/temporal/activities/supplier.activities.js";
import { WORKFLOWS_PATH } from "./src/temporal/workflow-bundle.js";

// The real implementation behind every supplier the workflow asks.
const suppliers: SupplierClients = {
  A: createHttpSupplierClient(env.SUPPLIER_A_URL),
  B: createHttpSupplierClient(env.SUPPLIER_B_URL),
};

const connection = await NativeConnection.connect({ address: env.TEMPORAL_ADDRESS });

const worker = await Worker.create({
  connection,
  namespace: env.TEMPORAL_NAMESPACE,
  taskQueue: env.TEMPORAL_TASK_QUEUE,
  workflowsPath: WORKFLOWS_PATH,
  activities: createSupplierActivities(suppliers),
});

console.log(`Worker polling task queue "${env.TEMPORAL_TASK_QUEUE}" on ${env.TEMPORAL_ADDRESS}`);

// Resolves after SIGINT/SIGTERM, once in-flight tasks have finished or been cancelled.
await worker.run();
await connection.close();
