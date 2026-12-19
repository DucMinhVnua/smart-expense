import { loadEnvConfig } from "@next/env";
import { parseEnv } from "../src/server/config/schema";

loadEnvConfig(process.cwd(), true);
try {
  parseEnv(process.env);
  console.log("Configuration is valid.");
} catch (error) {
  console.error(
    error instanceof Error ? error.message : "Invalid configuration",
  );
  process.exitCode = 1;
}
