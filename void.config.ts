import { defineConfig } from "void/config";
import {
  resolveWorkerEnvironmentName,
  WORKER_ENVIRONMENTS,
  WORKER_SHARED,
} from "./cloudflare-environments.ts";

const environment = resolveWorkerEnvironmentName();

export default defineConfig({
  worker: {
    // Void deploy default; bump deliberately.
    compatibility_date: "2026-09-11",
    compatibility_flags: ["nodejs_compat"],
  },
  cloudflare: {
    ...WORKER_SHARED,
    ...WORKER_ENVIRONMENTS[environment],
  },
});
