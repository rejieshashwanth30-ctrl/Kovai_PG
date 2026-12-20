import fs from "node:fs";
import path from "node:path";
import { createNeonPool } from "../src/lib/db";

function loadEnv() {
  const p = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(p)) return;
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

async function addConstraintIfMissing(
  client: import("pg").PoolClient,
  table: string,
  name: string,
  checkSql: string
) {
  const exists = await client.query(`SELECT 1 FROM pg_constraint WHERE conname = $1`, [name]);
  if (exists.rowCount === 0) {
    await client.query(`ALTER TABLE "${table}" ADD CONSTRAINT "${name}" CHECK (${checkSql})`);
    console.log(`Added constraint: ${name}`);
  }
}

async function main() {
  loadEnv();
  const conn = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!conn) throw new Error("DIRECT_URL / DATABASE_URL missing in .env");

  const pool = await createNeonPool(conn);
  try {
    const client = await pool.connect();
    try {
      // Enum values cannot be added inside a multi-statement rollback block in older PG setups — run separately with IF NOT EXISTS
      await client.query(`ALTER TYPE "AnalyticsEventType" ADD VALUE IF NOT EXISTS 'PROPERTY_UNSAVE'`);
      await client.query(`ALTER TYPE "AnalyticsEventType" ADD VALUE IF NOT EXISTS 'MAP_VIEW'`);

      await client.query("BEGIN");
      try {
        // Student preferences columns
        await client.query(`ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "food_preference" TEXT`);
        await client.query(`ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "ac_preference" TEXT`);
        await client.query(`ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "wifi_preference" TEXT`);
        await client.query(`ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "max_distance_km" INTEGER`);
        await client.query(`ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT NOW()`);

        // Property real monthly cost columns (nullable = "Not specified", never invented)
        await client.query(`ALTER TABLE "properties" ADD COLUMN IF NOT EXISTS "food_charge" INTEGER`);
        await client.query(`ALTER TABLE "properties" ADD COLUMN IF NOT EXISTS "food_included" BOOLEAN NOT NULL DEFAULT false`);
        await client.query(`ALTER TABLE "properties" ADD COLUMN IF NOT EXISTS "electricity_charge" INTEGER`);
        await client.query(`ALTER TABLE "properties" ADD COLUMN IF NOT EXISTS "electricity_included" BOOLEAN NOT NULL DEFAULT false`);
        await client.query(`ALTER TABLE "properties" ADD COLUMN IF NOT EXISTS "maintenance_charge" INTEGER`);
        await client.query(`ALTER TABLE "properties" ADD COLUMN IF NOT EXISTS "maintenance_included" BOOLEAN NOT NULL DEFAULT false`);
        await client.query(`ALTER TABLE "properties" ADD COLUMN IF NOT EXISTS "other_monthly_charge" INTEGER`);
        await client.query(`ALTER TABLE "properties" ADD COLUMN IF NOT EXISTS "other_charge_label" TEXT`);

        // Structured enquiry fields
        await client.query(`ALTER TABLE "enquiries" ADD COLUMN IF NOT EXISTS "budget" INTEGER`);
        await client.query(`ALTER TABLE "enquiries" ADD COLUMN IF NOT EXISTS "occupants" INTEGER`);
        await client.query(`ALTER TABLE "enquiries" ADD COLUMN IF NOT EXISTS "food_preference" TEXT`);
        await client.query(`ALTER TABLE "enquiries" ADD COLUMN IF NOT EXISTS "ac_preference" TEXT`);

        // Report reporter_id & updated_at
        await client.query(`ALTER TABLE "listing_reports" ADD COLUMN IF NOT EXISTS "reporter_id" TEXT`);
        await client.query(`ALTER TABLE "listing_reports" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT NOW()`);
        await client.query(`CREATE INDEX IF NOT EXISTS "listing_reports_reporter_id_idx" ON "listing_reports" ("reporter_id")`);

        // Property verification audit log table
        await client.query(`
          CREATE TABLE IF NOT EXISTS "property_verifications" (
            "id" TEXT NOT NULL,
            "property_id" TEXT NOT NULL,
            "admin_id" TEXT NOT NULL,
            "status" "VerificationStatus" NOT NULL,
            "notes" TEXT,
            "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT NOW(),
            "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT NOW(),
            CONSTRAINT "property_verifications_pkey" PRIMARY KEY ("id"),
            CONSTRAINT "property_verifications_property_id_fkey"
              FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE CASCADE ON UPDATE CASCADE
          )
        `);
        await client.query(
          `CREATE INDEX IF NOT EXISTS "property_verifications_property_id_created_at_idx" ON "property_verifications" ("property_id", "created_at")`
        );
        await client.query(
          `CREATE INDEX IF NOT EXISTS "property_verifications_status_idx" ON "property_verifications" ("status")`
        );

        // Integrity CHECK constraints
        await addConstraintIfMissing(
          client,
          "properties",
          "properties_charges_non_negative",
          "(food_charge IS NULL OR food_charge >= 0) AND (electricity_charge IS NULL OR electricity_charge >= 0) AND (maintenance_charge IS NULL OR maintenance_charge >= 0) AND (other_monthly_charge IS NULL OR other_monthly_charge >= 0)"
        );
        await addConstraintIfMissing(client, "enquiries", "enquiries_budget_positive", "budget IS NULL OR budget > 0");
        await addConstraintIfMissing(client, "enquiries", "enquiries_occupants_positive", "occupants IS NULL OR occupants >= 1");
        await addConstraintIfMissing(client, "students", "students_max_distance_valid", "max_distance_km IS NULL OR max_distance_km > 0");

        await client.query("COMMIT");
        console.log("Additive marketplace schema upgrade applied successfully to Neon!");
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      }

      const counts = await client.query(`
        SELECT
          (SELECT count(*)::int FROM locations) AS locations,
          (SELECT count(*)::int FROM properties) AS properties,
          (SELECT count(*)::int FROM property_verifications) AS verifications
      `);
      console.log("Counts:", counts.rows[0]);
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Upgrade failed:", err);
  process.exit(1);
});
