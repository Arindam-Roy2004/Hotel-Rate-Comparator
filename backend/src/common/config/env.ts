import "dotenv/config";
import { z } from "zod";

const booleanFlag = z
  .enum(["true", "false"])
  .default("true")
  .transform((v) => v === "true");

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  FRONTEND_ORIGIN: z.url().default("http://localhost:5173"),

  TEMPORAL_ADDRESS: z.string().min(1).default("localhost:7233"),
  TEMPORAL_NAMESPACE: z.string().min(1).default("default"),
  TEMPORAL_TASK_QUEUE: z.string().min(1).default("hotel-search"),

  // Where the worker's activities reach each supplier. They point at the mock
  // routes on this API by default; any service with the same contract works.
  SUPPLIER_A_URL: z.url().default("http://localhost:4000/supplierA"),
  SUPPLIER_B_URL: z.url().default("http://localhost:4000/supplierB"),

  // Mount /supplierA and /supplierB on the API. Turn off when real suppliers are used.
  MOCK_SUPPLIERS_ENABLED: booleanFlag,
});

export type Env = z.infer<typeof envSchema>;

const parseEnv = (): Env => {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
    console.error(`\nInvalid environment configuration:\n${issues}\n`);
    // Exit rather than limp along: every later failure would be harder to read.
    process.exit(1);
  }
  return result.data;
};

export const env = parseEnv();

export const isProd = env.NODE_ENV === "production";
