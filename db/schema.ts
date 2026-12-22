import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
export const growOperations = sqliteTable("grow_operations", {
  id: text("id").primaryKey(),
  phase: text("phase").notNull(),
  amount: integer("amount").notNull(),
  payload: text("payload").notNull(),
  receipt: text("receipt"),
  error: text("error"),
  created: integer("created").notNull(),
  updated: integer("updated").notNull(),
});
export const growLocks = sqliteTable("grow_locks", {
  pair: text("pair").primaryKey(),
  operation: text("operation").notNull(),
});

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  // pbkdf2$<iterations>$<salt>$<hash>, never the password itself
  password: text("password").notNull(),
  created: integer("created").notNull(),
});
export const sessions = sqliteTable("sessions", {
  // SHA-256 of the cookie value, so a database leak does not expose live logins
  id: text("id").primaryKey(),
  user: text("user").notNull(),
  expires: integer("expires").notNull(),
});
export const authAttempts = sqliteTable("auth_attempts", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  until: integer("until").notNull(),
});
