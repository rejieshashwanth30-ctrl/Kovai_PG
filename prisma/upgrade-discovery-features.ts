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
 * Additive, idempotent Neon PostgreSQL schema upgrade for the 4 discovery features:
 * - Multi-language / newcomer support (properties.languages_spoken, students.preferred_languages)
 * - Structured food preferences (food_available, food_types, dietary_options, self_cooking_allowed, kitchen_available)
 * - Structured house rules (curfew_time, visitor_policy, visitor_time, laundry_options, power_backup)
 * - Commute reality (nearest_main_road, nearest_bus_stop, approx_walk_time, two_wheeler_parking)
 *
 * Strictly non-destructive: preserves every existing table and row untouched.
 */
async function main() {
  loadEnv();
  const pool = await createNeonPool(process.env.DIRECT_URL ?? process.env.DATABASE_URL);
  try {
    const client = await pool.connect();
    try {
      const beforeProps = await client.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM "properties"');
      const beforeStudents = await client.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM "students"');

      await client.query("BEGIN");
      try {
        await client.query(`
          ALTER TABLE "properties"
            ADD COLUMN IF NOT EXISTS "languages_spoken" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
            ADD COLUMN IF NOT EXISTS "food_available" BOOLEAN,
            ADD COLUMN IF NOT EXISTS "food_types" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
            ADD COLUMN IF NOT EXISTS "dietary_options" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
            ADD COLUMN IF NOT EXISTS "self_cooking_allowed" BOOLEAN,
            ADD COLUMN IF NOT EXISTS "kitchen_available" BOOLEAN,
            ADD COLUMN IF NOT EXISTS "curfew_time" TEXT,
            ADD COLUMN IF NOT EXISTS "visitor_policy" TEXT,
            ADD COLUMN IF NOT EXISTS "visitor_time" TEXT,
            ADD COLUMN IF NOT EXISTS "laundry_options" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
            ADD COLUMN IF NOT EXISTS "power_backup" TEXT,
            ADD COLUMN IF NOT EXISTS "nearest_main_road" TEXT,
            ADD COLUMN IF NOT EXISTS "nearest_bus_stop" TEXT,
            ADD COLUMN IF NOT EXISTS "approx_walk_time" TEXT,
            ADD COLUMN IF NOT EXISTS "two_wheeler_parking" TEXT;
        `);

        await client.query(`
          ALTER TABLE "students"
            ADD COLUMN IF NOT EXISTS "preferred_languages" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
        `);

        await client.query(`
          CREATE INDEX IF NOT EXISTS "properties_languages_spoken_gin_idx"
          ON "properties" USING GIN ("languages_spoken");
        `);

        await client.query("COMMIT");
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      }

      const afterProps = await client.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM "properties"');
      const afterStudents = await client.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM "students"');
      console.log(
        `NEON_DISCOVERY_UPGRADE: COMMITTED (properties ${beforeProps.rows[0]?.count}->${afterProps.rows[0]?.count}, students ${beforeStudents.rows[0]?.count}->${afterStudents.rows[0]?.count})`
      );
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Discovery upgrade failed:", err instanceof Error ? err.message : "ERROR");
  process.exit(1);
});
