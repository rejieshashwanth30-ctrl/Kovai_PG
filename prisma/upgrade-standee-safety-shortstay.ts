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
 * Additive, idempotent Neon PostgreSQL schema upgrade for:
 * - Short-Stay / Parent Visit Mode
 * - Safety & Local Reality
 * - PG QR Standee & feature analytics enum values
 *
 * Strictly non-destructive: preserves every existing row and table untouched.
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

      // Enum additions must run outside a transaction block on older Postgres configs;
      // Neon PG16 supports IF NOT EXISTS cleanly outside BEGIN/COMMIT.
      for (const val of [
        "SHORT_STAY_VIEW",
        "SAFETY_SECTION_VIEW",
        "QR_PREVIEW",
        "QR_DOWNLOAD",
        "QR_SCAN",
      ]) {
        await client.query(`ALTER TYPE "AnalyticsEventType" ADD VALUE IF NOT EXISTS '${val}';`);
      }

      await client.query("BEGIN");
      try {
        await client.query(`
          ALTER TABLE "properties"
            ADD COLUMN IF NOT EXISTS "short_stay_available" BOOLEAN NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS "short_stay_daily_available" BOOLEAN NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS "short_stay_weekly_available" BOOLEAN NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS "short_stay_daily_price" INTEGER,
            ADD COLUMN IF NOT EXISTS "short_stay_weekly_price" INTEGER,
            ADD COLUMN IF NOT EXISTS "short_stay_minimum_nights" INTEGER,
            ADD COLUMN IF NOT EXISTS "short_stay_notes" TEXT,
            ADD COLUMN IF NOT EXISTS "entrance_cctv" TEXT NOT NULL DEFAULT 'NOT_PROVIDED',
            ADD COLUMN IF NOT EXISTS "security_guard" TEXT NOT NULL DEFAULT 'NOT_PROVIDED',
            ADD COLUMN IF NOT EXISTS "street_lighting" TEXT NOT NULL DEFAULT 'NOT_PROVIDED',
            ADD COLUMN IF NOT EXISTS "secure_entrance" TEXT NOT NULL DEFAULT 'NOT_PROVIDED',
            ADD COLUMN IF NOT EXISTS "drinking_water_source" TEXT NOT NULL DEFAULT 'NOT_PROVIDED',
            ADD COLUMN IF NOT EXISTS "waterlogging_status" TEXT NOT NULL DEFAULT 'NOT_PROVIDED',
            ADD COLUMN IF NOT EXISTS "waterlogging_notes" TEXT;
        `);

        await client.query(`
          DO $$ BEGIN
            ALTER TABLE "properties"
              ADD CONSTRAINT "properties_short_stay_daily_price_check"
              CHECK ("short_stay_daily_price" IS NULL OR ("short_stay_daily_price" >= 100 AND "short_stay_daily_price" <= 50000));
          EXCEPTION WHEN duplicate_object THEN NULL;
          END $$;
        `);

        await client.query(`
          DO $$ BEGIN
            ALTER TABLE "properties"
              ADD CONSTRAINT "properties_short_stay_weekly_price_check"
              CHECK ("short_stay_weekly_price" IS NULL OR ("short_stay_weekly_price" >= 500 AND "short_stay_weekly_price" <= 200000));
          EXCEPTION WHEN duplicate_object THEN NULL;
          END $$;
        `);

        await client.query(`
          DO $$ BEGIN
            ALTER TABLE "properties"
              ADD CONSTRAINT "properties_short_stay_min_nights_check"
              CHECK ("short_stay_minimum_nights" IS NULL OR ("short_stay_minimum_nights" >= 1 AND "short_stay_minimum_nights" <= 30));
          EXCEPTION WHEN duplicate_object THEN NULL;
          END $$;
        `);

        await client.query(`
          CREATE INDEX IF NOT EXISTS "properties_short_stay_verified_idx"
          ON "properties" ("short_stay_available")
          WHERE "short_stay_available" = true AND "verification_status" = 'verified';
        `);

        await client.query("COMMIT");
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      }

      const afterProps = await client.query<{ count: string }>(
        'SELECT COUNT(*)::text AS count FROM "properties"'
      );
      console.log(
        `NEON_SHORTSTAY_SAFETY_QR_UPGRADE: COMMITTED (properties ${beforeProps.rows[0]?.count}->${afterProps.rows[0]?.count})`
      );
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Upgrade failed:", err instanceof Error ? err.message : "ERROR");
  process.exit(1);
});
