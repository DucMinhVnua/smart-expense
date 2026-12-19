"use client";
import posthog from "posthog-js";
import { ingestionHost } from "@/shared/posthog-host";

let initialized = false;
// Invoke only on an explicit user discard, never on navigation or unmount.
export function discardParse(
  userId: string,
  parseId: string,
  reason: "cancel" | "switch_to_manual",
) {
  if (!initialized) {
    posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY!, {
      api_host: ingestionHost(process.env.NEXT_PUBLIC_POSTHOG_HOST!),
      autocapture: false,
      capture_pageview: false,
      capture_pageleave: false,
      disable_session_recording: true,
      disable_surveys: true,
      disable_external_dependency_loading: true,
      persistence: "memory",
      advanced_disable_flags: true,
      before_send: (event) => {
        if (!event || event.event !== "ai_parse_discarded") return null;
        const { user_id, parse_id, variant, reason, token } = event.properties;
        return {
          ...event,
          properties: {
            token,
            distinct_id: user_id,
            user_id,
            parse_id,
            variant,
            reason,
            $geoip_disable: true,
          },
        };
      },
    });
    initialized = true;
  }
  posthog.capture("ai_parse_discarded", {
    user_id: userId,
    parse_id: parseId,
    variant: "default",
    reason,
  });
}
