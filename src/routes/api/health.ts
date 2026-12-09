import { createFileRoute } from "@tanstack/react-router";
import { env } from "cloudflare:workers";
import { createHealthResponse } from "@/lib/health";

export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: () => createHealthResponse(env),
    },
  },
});
