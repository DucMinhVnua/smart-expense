import "server-only";
import { PostHog } from "posthog-node";
import { ingestionHost } from "@/shared/posthog-host";
import { env } from "../config/env";

type Event =
  | { item_count: number; confidence: number[]; cached: boolean }
  | { http_status: number; error_category: string };
export async function trackParse(
  userId: string,
  parseId: string,
  latency: number,
  event: Event,
) {
  return capture(
    userId,
    "cached" in event ? "ai_parse_succeeded" : "ai_parse_failed",
    { parse_id: parseId, variant: "default", latency_ms: latency, ...event },
  );
}
export async function capture(
  userId: string,
  name: string,
  properties: Record<string, unknown>,
) {
  if (process.env.DISABLE_SERVER_ANALYTICS === "1") return;
  try {
    const client = new PostHog(env.NEXT_PUBLIC_POSTHOG_KEY, {
      host: ingestionHost(env.NEXT_PUBLIC_POSTHOG_HOST),
      disableGeoip: true,
      fetchRetryCount: 0,
      requestTimeout: 2500,
    });
    await client.captureImmediate({
      distinctId: userId,
      event: name,
      properties: {
        user_id: userId,
        ...properties,
      },
    });
    await client.shutdown();
  } catch {
    console.warn("PostHog delivery failed");
  }
}
