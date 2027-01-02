import fs from "node:fs";
import path from "node:path";
import { createNeonPool } from "../src/lib/db";

function loadEnv() {
  for (const name of [".env.local", ".env"]) {
    const p = path.resolve(process.cwd(), name);
    if (!fs.existsSync(p)) continue;
    for (const line of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
      const t = line.trim();
      if (!t || t.startsWith("#")) continue;
      const eq = t.indexOf("=");
      if (eq === -1) continue;
      const k = t.slice(0, eq).trim();
      let v = t.slice(eq + 1).trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
        v = v.slice(1, -1);
      }
      if (!process.env[k]) process.env[k] = v;
    }
  }
}

/**
 * Additive, idempotent Neon PostgreSQL schema upgrade for first-party
 * Anonymous Visitor Analytics & Live Visitor Tracking (Admin-only reads).
 * Strictly non-destructive: preserves every existing table and row untouched.
 */
async function main() {
  loadEnv();
  const pool = await createNeonPool(process.env.DIRECT_URL ?? process.env.DATABASE_URL);
  try {
    const client = await pool.connect();
    try {
      const beforeProps = await client.query<{ count: string }>(
        'SELECT COUNT(*)::text AS count FROM "properties"'
      );

      await client.query("BEGIN");
      try {
        await client.query(`
          CREATE TABLE IF NOT EXISTS "anonymous_visitors" (
            "id" TEXT NOT NULL,
            "visitor_id" TEXT NOT NULL,
            "first_seen_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "last_seen_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "first_path" TEXT NOT NULL,
            "last_path" TEXT NOT NULL,
            "first_referrer" TEXT,
            "page_views" INTEGER NOT NULL DEFAULT 1,
            "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT "anonymous_visitors_pkey" PRIMARY KEY ("id"),
            CONSTRAINT "anonymous_visitors_page_views_check" CHECK ("page_views" >= 0)
          );
        `);

        await client.query(`
          CREATE UNIQUE INDEX IF NOT EXISTS "anonymous_visitors_visitor_id_key"
          ON "anonymous_visitors" ("visitor_id");
        `);
        await client.query(`
          CREATE INDEX IF NOT EXISTS "anonymous_visitors_last_seen_at_idx"
          ON "anonymous_visitors" ("last_seen_at");
        `);
        await client.query(`
          CREATE INDEX IF NOT EXISTS "anonymous_visitors_first_seen_at_idx"
          ON "anonymous_visitors" ("first_seen_at");
        `);
        await client.query(`
          CREATE INDEX IF NOT EXISTS "anonymous_visitors_created_at_idx"
          ON "anonymous_visitors" ("created_at");
        `);

        await client.query(`
          CREATE TABLE IF NOT EXISTS "anonymous_visitor_days" (
            "id" TEXT NOT NULL,
            "visitor_id" TEXT NOT NULL,
            "day" DATE NOT NULL,
            "is_new" BOOLEAN NOT NULL DEFAULT false,
            "page_views" INTEGER NOT NULL DEFAULT 1,
            "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT "anonymous_visitor_days_pkey" PRIMARY KEY ("id"),
            CONSTRAINT "anonymous_visitor_days_page_views_check" CHECK ("page_views" >= 0),
            CONSTRAINT "anonymous_visitor_days_visitor_id_fkey"
              FOREIGN KEY ("visitor_id") REFERENCES "anonymous_visitors"("visitor_id")
              ON DELETE CASCADE ON UPDATE CASCADE
          );
        `);

        await client.query(`
          CREATE UNIQUE INDEX IF NOT EXISTS "anonymous_visitor_days_visitor_id_day_key"
          ON "anonymous_visitor_days" ("visitor_id", "day");
        `);
        await client.query(`
          CREATE INDEX IF NOT EXISTS "anonymous_visitor_days_day_is_new_idx"
          ON "anonymous_visitor_days" ("day", "is_new");
        `);

        await client.query("COMMIT");
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      }

      const afterProps = await client.query<{ count: string }>(
        'SELECT COUNT(*)::text AS count FROM "properties"'
      );
      const counts = await client.query<{ visitors: string; days: string }>(
        'SELECT (SELECT COUNT(*)::text FROM "anonymous_visitors") AS visitors, (SELECT COUNT(*)::text FROM "anonymous_visitor_days") AS days'
      );
      console.log(
        `NEON_VISITOR_ANALYTICS_UPGRADE: COMMITTED (properties ${beforeProps.rows[0]?.count}->${afterProps.rows[0]?.count}, visitors=${counts.rows[0]?.visitors}, days=${counts.rows[0]?.days})`
      );
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("NEON_VISITOR_ANALYTICS_UPGRADE_FAILED:", err instanceof Error ? err.message : "UNKNOWN");
  process.exit(1);
});
