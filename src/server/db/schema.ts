import { sql } from "drizzle-orm";
import {
  pgTable,
  integer,
  pgEnum,
  uuid,
  text,
  boolean,
  timestamp,
  date,
  numeric,
  check,
  index,
  unique,
  primaryKey,
} from "drizzle-orm/pg-core";

const time = (name: string) => timestamp(name, { withTimezone: true });
const money = (name: string) => numeric(name, { precision: 18, scale: 2 });
export const aiLimits = pgTable(
  "ai_limits",
  {
    key: text("key").primaryKey(),
    windowStart: time("window_start").notNull(),
    hits: integer("hits").notNull(),
  },
  (t) => [index("ai_limits_window").on(t.windowStart)],
);
const audit = () => ({
  createdAt: time("created_at").defaultNow().notNull(),
  updatedAt: time("updated_at")
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
});

// Better Auth generates string identifiers.
export const user = pgTable(
  "users",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").unique().notNull(),
    emailVerified: boolean("email_verified").default(false).notNull(),
    image: text("image"),
    currency: text("currency").default("VND").notNull(),
    timezone: text("timezone").default("Asia/Ho_Chi_Minh").notNull(),
    monthlyBudget: money("monthly_budget"),
    ...audit(),
  },
  (t) => [
    check(
      "monthly_budget_valid",
      sql`${t.monthlyBudget} >= 0 AND ${t.monthlyBudget} <> 'NaN'`,
    ),
  ],
);
const owner = () =>
  text("user_id")
    .notNull()
    .references(() => user.id);
export const session = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    token: text("token").unique().notNull(),
    expiresAt: time("expires_at").notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: owner(),
    ...audit(),
  },
  (t) => [index("sessions_user").on(t.userId)],
);
export const account = pgTable(
  "accounts",
  {
    id: text("id").primaryKey(),
    userId: owner(),
    providerId: text("provider_id").notNull(),
    accountId: text("account_id").notNull(),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: time("access_token_expires_at"),
    refreshTokenExpiresAt: time("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    ...audit(),
  },
  (t) => [
    unique().on(t.providerId, t.accountId),
    index("accounts_user").on(t.userId),
  ],
);
export const verification = pgTable(
  "verifications",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: time("expires_at").notNull(),
    ...audit(),
  },
  (t) => [index("verifications_identifier").on(t.identifier)],
);

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    slug: text("slug").unique().notNull(),
    budgetLimit: money("budget_limit"),
  },
  (t) => [
    check(
      "default_limit_valid",
      sql`${t.budgetLimit} > 0 AND ${t.budgetLimit} <> 'NaN'`,
    ),
  ],
);
const categoryRef = () =>
  uuid("category_id")
    .notNull()
    .references(() => categories.id);
export const categoryBudgets = pgTable(
  "category_budgets",
  {
    userId: owner(),
    categoryId: categoryRef(),
    budgetMonth: date("budget_month").notNull(),
    budgetLimit: money("budget_limit").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.budgetMonth, t.categoryId] }),
    check("first_day", sql`extract(day from ${t.budgetMonth}) = 1`),
    check(
      "limit_valid",
      sql`${t.budgetLimit} > 0 AND ${t.budgetLimit} <> 'NaN'`,
    ),
  ],
);
export const transactionType = pgEnum("transaction_type", [
  "expense",
  "income",
]);
export const transactionSource = pgEnum("transaction_source", [
  "ai_assisted",
  "manual",
]);
export const transactions = pgTable(
  "transactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: owner(),
    categoryId: categoryRef(),
    amount: money("amount").notNull(),
    type: transactionType("type").notNull(),
    note: text("note").notNull().default(""),
    occurredAt: time("occurred_at").notNull(),
    source: transactionSource("source").notNull(),
    parseId: uuid("parse_id"),
    ...audit(),
  },
  (t) => [
    check("amount_valid", sql`${t.amount} > 0 AND ${t.amount} <> 'NaN'`),
    check(
      "parse_source",
      sql`(${t.source} = 'ai_assisted') = (${t.parseId} IS NOT NULL)`,
    ),
    index("transactions_user_date").on(t.userId, t.occurredAt.desc()),
    index("transactions_user_category_date").on(
      t.userId,
      t.categoryId,
      t.occurredAt.desc(),
    ),
  ],
);
