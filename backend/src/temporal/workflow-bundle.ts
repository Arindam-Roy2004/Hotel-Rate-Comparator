import path from "node:path";
import { fileURLToPath } from "node:url";

// Run through tsx the sources are .ts; after `tsc` they are .js.
const extension = path.extname(fileURLToPath(import.meta.url));

export const WORKFLOWS_PATH = fileURLToPath(new URL(`./workflows/index${extension}`, import.meta.url));
