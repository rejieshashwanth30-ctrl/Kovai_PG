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
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
      if (!process.env[k]) process.env[k] = v;
    }
  }
}

/**
 * Additive, idempotent Neon PostgreSQL schema upgrade for the production remediation:
 * - owners.enquiry_alerts / owners.stale_reminders
 * - reviews.student_id + UNIQUE(property_id, student_id)
 * - contact_messages table + enum
 * - platform_settings table + default row
 * Zero destructive operations; preserves all existing rows.
 */
async function main() {
  loadEnv();
  const pool = await createNeonPool(process.env.DIRECT_URL ?? process.env.DATABASE_URL);
  try {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      try {
        await client.query(`
          DO $$ BEGIN
            CREATE TYPE "ContactMessageStatus" AS ENUM ('new', 'read', 'resolved');
          EXCEPTION WHEN duplicate_object THEN NULL;
          END $$;
        `);

        await client.query(`
          ALTER TABLE "owners"
            ADD COLUMN IF NOT EXISTS "enquiry_alerts" BOOLEAN NOT NULL DEFAULT true,
            ADD COLUMN IF NOT EXISTS "stale_reminders" BOOLEAN NOT NULL DEFAULT true;
        `);

        await client.query(`
          ALTER TABLE "reviews"
            ADD COLUMN IF NOT EXISTS "student_id" TEXT;
        `);

        await client.query(`
          DO $$ BEGIN
            ALTER TABLE "reviews"
              ADD CONSTRAINT "reviews_student_id_fkey"
              FOREIGN KEY ("student_id") REFERENCES "students"("id")
              ON DELETE SET NULL ON UPDATE CASCADE;
          EXCEPTION WHEN duplicate_object THEN NULL;
          END $$;
        `);

        await client.query(`CREATE INDEX IF NOT EXISTS "reviews_student_id_idx" ON "reviews" ("student_id");`);
        await client.query(`CREATE UNIQUE INDEX IF NOT EXISTS "reviews_property_id_student_id_key" ON "reviews" ("property_id", "student_id");`);

        await client.query(`
          CREATE TABLE IF NOT EXISTS "contact_messages" (
            "id" TEXT NOT NULL,
            "name" TEXT NOT NULL,
            "email" TEXT NOT NULL,
            "topic" TEXT NOT NULL,
            "message" TEXT NOT NULL,
            "status" "ContactMessageStatus" NOT NULL DEFAULT 'new',
            "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT "contact_messages_pkey" PRIMARY KEY ("id")
          );
        `);
        await client.query(`CREATE INDEX IF NOT EXISTS "contact_messages_status_created_at_idx" ON "contact_messages" ("status", "created_at");`);

        await client.query(`
          CREATE TABLE IF NOT EXISTS "platform_settings" (
            "id" TEXT NOT NULL DEFAULT 'default',
            "city_label" TEXT NOT NULL DEFAULT 'Coimbatore',
            "stale_availability_days" INTEGER NOT NULL DEFAULT 14,
            "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT "platform_settings_pkey" PRIMARY KEY ("id"),
            CONSTRAINT "platform_settings_stale_days_valid" CHECK ("stale_availability_days" >= 1 AND "stale_availability_days" <= 180)
          );
        `);
        await client.query(`
          INSERT INTO "platform_settings" ("id", "city_label", "stale_availability_days")
          VALUES ('default', 'Coimbatore', 14)
          ON CONFLICT ("id") DO NOTHING;
        `);

        await client.query("COMMIT");
        console.log("NEON_REMEDIATION_UPGRADE: COMMITTED");
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      }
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
