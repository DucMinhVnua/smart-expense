export function ingestionHost(value: string) {
  const url = new URL(value);
  if (["us.posthog.com", "eu.posthog.com"].includes(url.hostname)) {
    url.hostname = url.hostname.replace(".posthog.com", ".i.posthog.com");
  }
  return url.href.replace(/\/$/, "");
}
