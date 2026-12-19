import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { user, account, session, verification } from "../db/schema";

export function authOptions(
  db: Parameters<typeof drizzleAdapter>[0],
  config: {
    BETTER_AUTH_URL: string;
    BETTER_AUTH_SECRET: string;
    GOOGLE_CLIENT_ID: string;
    GOOGLE_CLIENT_SECRET: string;
  },
) {
  return {
    appName: "Smart Expense",
    baseURL: config.BETTER_AUTH_URL,
    secret: config.BETTER_AUTH_SECRET,
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: { user, account, session, verification },
    }),
    socialProviders: {
      google: {
        clientId: config.GOOGLE_CLIENT_ID,
        clientSecret: config.GOOGLE_CLIENT_SECRET,
      },
    },
    advanced: {
      useSecureCookies: new URL(config.BETTER_AUTH_URL).protocol === "https:",
      defaultCookieAttributes: { httpOnly: true, sameSite: "lax" as const },
    },
  };
}
