import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { defineConfig } from "drizzle-kit";

const databaseUrl = process.env.DATABASE_URL ?? "./data/app.db";
const sqlitePath = databaseUrl.startsWith("file:")
  ? databaseUrl.slice(5)
  : databaseUrl;

// drizzle-kit opens the file before the application bootstrap gets a chance to
// create its parent directory. Keep a fresh checkout's first db:push working.
if (!/^postgres(?:ql)?:\/\//.test(sqlitePath)) {
  fs.mkdirSync(path.dirname(path.resolve(sqlitePath)), { recursive: true });
}

export default defineConfig({
  dialect: "sqlite",
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  dbCredentials: {
    url: databaseUrl,
  },
  verbose: true,
  strict: true,
});
