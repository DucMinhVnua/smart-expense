import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { betterAuth } from "better-auth";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { authOptions } from "../../src/server/auth/options";
import { session } from "../../src/server/db/schema";

test("Google callback, database session, HttpOnly cookie and revocation", async (t) => {
  const client = new PGlite();
  t.after(() => client.close());
  const db = drizzle(client);
  await migrate(db, { migrationsFolder: "db/migrations" });
  const origin = "https://example.test";
  const options = authOptions(db, {
    BETTER_AUTH_URL: origin,
    BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
    GOOGLE_CLIENT_ID: "test",
    GOOGLE_CLIENT_SECRET: "test",
  });
  const auth = betterAuth(options);
  const headers = new Headers({ origin });
  assert.equal(await auth.api.getSession({ headers }), null);
  const google = await auth.api.signInSocial({
    headers,
    body: { provider: "google", callbackURL: "/" },
  });
  assert.equal(
    new URL(google.url!).searchParams.get("redirect_uri"),
    origin + "/api/auth/callback/google",
  );
  // Use a local test-only sign-up to issue a session without contacting Google.
  const fixture = betterAuth({
    ...options,
    emailAndPassword: { enabled: true },
  });
  const response = await fixture.api.signUpEmail({
    headers,
    body: {
      name: "Lan",
      email: "lan@example.com",
      password: "example-password",
    },
    asResponse: true,
  });
  const cookie = response.headers
    .getSetCookie()
    .find((value) => value.includes("session_token="));
  assert.ok(cookie);
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /Secure/i);
  headers.set("cookie", cookie.split(";")[0]);
  const active = await auth.api.getSession({ headers });
  assert.equal(active?.user.name, "Lan");
  assert.equal((await db.select().from(session)).length, 1);
  await auth.api.signOut({ headers });
  assert.equal(await auth.api.getSession({ headers }), null);
  assert.equal((await db.select().from(session)).length, 0);
});
