import assert from "node:assert/strict";
import test from "node:test";
import { parseEnv } from "../../src/server/config/schema";

const config = {
  NEXT_PUBLIC_APP_URL: "http://localhost:3000",
  DATABASE_URL: "postgresql://localhost/dev",
  DIRECT_DATABASE_URL: "postgres://localhost/dev",
  BETTER_AUTH_SECRET: "a".repeat(32),
  BETTER_AUTH_URL: "http://localhost:3000",
  GOOGLE_CLIENT_ID: "id",
  GOOGLE_CLIENT_SECRET: "secret",
  GEMINI_API_KEY: "key",
  GEMINI_MODEL: "model",
  NEXT_PUBLIC_POSTHOG_KEY: "project",
  NEXT_PUBLIC_POSTHOG_HOST: "https://us.i.posthog.com",
};

test("accepts local configuration without Redis and strips unrelated keys", () => {
  assert.deepEqual(parseEnv({ ...config, EXTRA: "ignore" }), config);
});

test("reports invalid variable names without revealing values", () => {
  assert.throws(
    () =>
      parseEnv({
        ...config,
        DATABASE_URL: "https://private.example",
        BETTER_AUTH_SECRET: "short",
        GEMINI_MODEL: " ",
      }),
    {
      message:
        "Missing or invalid configuration: DATABASE_URL, BETTER_AUTH_SECRET, GEMINI_MODEL",
    },
  );
});
