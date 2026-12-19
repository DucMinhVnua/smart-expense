import { z } from "zod";

const required = z.string().trim().min(1);
const appUrl = z.url({ protocol: /^https?$/ });
const postgres = z.url({ protocol: /^postgres(ql)?$/ });

export const envSchema = z.object({
  NEXT_PUBLIC_APP_URL: appUrl,
  DATABASE_URL: postgres,
  DIRECT_DATABASE_URL: postgres,
  BETTER_AUTH_SECRET: z.string().trim().min(32),
  BETTER_AUTH_URL: appUrl,
  GOOGLE_CLIENT_ID: required,
  GOOGLE_CLIENT_SECRET: required,
  GEMINI_API_KEY: required,
  GEMINI_MODEL: required,
  NEXT_PUBLIC_POSTHOG_KEY: required,
  NEXT_PUBLIC_POSTHOG_HOST: z.httpUrl(),
});

export function parseEnv(input: Record<string, string | undefined>) {
  const result = envSchema.safeParse(input);
  if (result.success) return result.data;
  const fields = result.error.issues.map((issue) => issue.path.join("."));
  throw new Error("Missing or invalid configuration: " + fields.join(", "));
}
