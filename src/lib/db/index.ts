import fs from "fs";
import path from "path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";

/**
 * Database bootstrap.
 *
 * Development/preview runs on an embedded SQLite file so the whole product is
 * self-contained and needs no external services. To run on Neon/Supabase
 * Postgres in production, swap this file for the `drizzle-orm/postgres-js`
 * driver and keep `schema.ts` as the single source of truth.
 */

function resolveDatabasePath(): string {
  const raw = process.env.DATABASE_URL ?? "./data/app.db";
  const withoutScheme = raw.startsWith("file:") ? raw.slice(5) : raw;
  if (withoutScheme.startsWith("postgres://") || withoutScheme.startsWith("postgresql://")) {
    // Guard against accidentally booting SQLite against a Postgres URL.
    throw new Error(
      "DATABASE_URL points at Postgres. Configure src/lib/db/index.ts with the postgres-js driver first.",
    );
  }
  return path.isAbsolute(withoutScheme)
    ? withoutScheme
    : path.join(process.cwd(), withoutScheme);
}

const dbPath = resolveDatabasePath();
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const globalForDb = globalThis as unknown as {
  __shiftsaSqlite?: Database.Database;
};

const sqlite =
  globalForDb.__shiftsaSqlite ?? new Database(dbPath);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");
sqlite.pragma("busy_timeout = 5000");

if (process.env.NODE_ENV !== "production") {
  globalForDb.__shiftsaSqlite = sqlite;
}

export const rawDb = sqlite;
export const db = drizzle(sqlite, { schema });
export { schema };
export type Database = typeof db;
