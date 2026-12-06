import { env } from "cloudflare:workers";

export function readAppGreeting() {
  const appNameValue = (env as { APP_NAME?: unknown }).APP_NAME;
  const appName =
    typeof appNameValue === "string" && appNameValue.length > 0 ? appNameValue : "rushuploads";

  return {
    appName,
    runtime: navigator.userAgent,
  };
}
