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
  const exists = await client.query(
    `SELECT 1 FROM pg_constraint WHERE conname = $1`,
    [name]
  );
  if (exists.rowCount === 0) {
    await client.query(`ALTER TABLE "${table}" ADD CONSTRAINT "${name}" CHECK (${checkSql})`);
    console.log(`Added constraint: ${name}`);
  } else {
    console.log(`Constraint already exists: ${name}`);
  }
}

async function main() {
  loadEnv();
  const pool = await createNeonPool(process.env.DIRECT_URL ?? process.env.DATABASE_URL);
  try {
    const client = await pool.connect();
    try {
      // 1. Add missing integrity CHECK constraints
      await addConstraintIfMissing(client, "rooms", "rooms_rent_positive", "monthly_rent > 0");
      await addConstraintIfMissing(client, "rooms", "rooms_deposit_non_negative", "deposit >= 0");
      await addConstraintIfMissing(
        client,
        "rooms",
        "rooms_beds_valid",
        "total_beds >= 1 AND available_beds >= 0 AND available_beds <= total_beds"
      );
      await addConstraintIfMissing(
        client,
        "properties",
        "properties_beds_valid",
        "total_beds >= 0 AND available_beds >= 0 AND available_beds <= total_beds"
      );
      await addConstraintIfMissing(
        client,
        "properties",
        "properties_coords_valid",
        "lat >= -90 AND lat <= 90 AND lng >= -180 AND lng <= 180"
      );
      await addConstraintIfMissing(
        client,
        "reviews",
        "reviews_rating_range",
        "rating >= 1 AND rating <= 5"
      );

      // 2. Add missing query indexes
      const indexes = [
        `CREATE INDEX IF NOT EXISTS "properties_created_at_idx" ON "properties" ("created_at")`,
        `CREATE INDEX IF NOT EXISTS "properties_updated_at_idx" ON "properties" ("updated_at")`,
        `CREATE INDEX IF NOT EXISTS "properties_lat_lng_idx" ON "properties" ("lat", "lng")`,
        `CREATE INDEX IF NOT EXISTS "enquiries_student_id_status_idx" ON "enquiries" ("student_id", "status")`,
      ];
      for (const sql of indexes) {
        await client.query(sql);
      }
      console.log("Indexes verified.");

      // 3. Check for any orphan rows or constraint violations in seeded data
      const invalidBeds = await client.query(
        `SELECT id FROM properties WHERE available_beds < 0 OR available_beds > total_beds`
      );
      const invalidRooms = await client.query(
        `SELECT id FROM rooms WHERE monthly_rent <= 0 OR available_beds < 0 OR available_beds > total_beds`
      );
      console.log(`Integrity audit: invalidProperties=${invalidBeds.rowCount}, invalidRooms=${invalidRooms.rowCount}`);

      // 4. Real transactional CRUD + CHECK constraint rejection test (always rolled back!)
      await client.query("BEGIN");
      try {
        const testId = `audit-loc-${Date.now()}`;
        await client.query(
          `INSERT INTO locations (id, name, slug, city, pincode, lat, lng, active, landmarks, updated_at)
           VALUES ($1, 'Audit Test Area', $1, 'Coimbatore', '641004', 11.02, 77.00, true, '{}', NOW())`,
          [testId]
        );
        const readRes = await client.query(`SELECT name FROM locations WHERE id = $1`, [testId]);
        if (readRes.rows[0]?.name !== "Audit Test Area") throw new Error("CRUD READ mismatch");
        await client.query(`UPDATE locations SET pincode = '641012' WHERE id = $1`, [testId]);
        const updRes = await client.query(`SELECT pincode FROM locations WHERE id = $1`, [testId]);
        if (updRes.rows[0]?.pincode !== "641012") throw new Error("CRUD UPDATE mismatch");
        await client.query(`DELETE FROM locations WHERE id = $1`, [testId]);
        console.log("CRUD test (INSERT -> SELECT -> UPDATE -> DELETE): PASSED");

        // Negative rent check via savepoint
        await client.query("SAVEPOINT sp_rent");
        let rentRejected = false;
        try {
          await client.query(
            `INSERT INTO rooms (id, property_id, label, sharing, monthly_rent, deposit, total_beds, available_beds)
             VALUES ('audit-bad-room', 'prop-sri-sai-residency', 'Bad', 2, -500, 0, 2, 1)`
          );
        } catch {
          rentRejected = true;
          await client.query("ROLLBACK TO SAVEPOINT sp_rent");
        }
        console.log(`CHECK constraint (negative rent rejected): ${rentRejected ? "PASSED" : "FAILED"}`);

        // available_beds > total_beds check via savepoint
        await client.query("SAVEPOINT sp_beds");
        let bedsRejected = false;
        try {
          await client.query(
            `INSERT INTO rooms (id, property_id, label, sharing, monthly_rent, deposit, total_beds, available_beds)
             VALUES ('audit-bad-beds', 'prop-sri-sai-residency', 'Bad', 2, 5000, 0, 2, 5)`
          );
        } catch {
          bedsRejected = true;
          await client.query("ROLLBACK TO SAVEPOINT sp_beds");
        }
        console.log(`CHECK constraint (available_beds > total_beds rejected): ${bedsRejected ? "PASSED" : "FAILED"}`);
      } finally {
        await client.query("ROLLBACK");
        console.log("Transaction rolled back cleanly (zero test data persisted).");
      }

      // 5. Check all FK columns have supporting indexes
      const unindexedFks = await client.query<{ table_name: string; fk_column: string }>(`
        SELECT conrelid::regclass::text AS table_name, a.attname AS fk_column
        FROM pg_constraint c
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
        WHERE c.contype = 'f'
          AND NOT EXISTS (
            SELECT 1 FROM pg_index i
            WHERE i.indrelid = c.conrelid AND a.attnum = ANY(i.indkey)
          )
      `);
      console.log(`Unindexed foreign keys: ${unindexedFks.rowCount}`);
      if ((unindexedFks.rowCount ?? 0) > 0) {
        console.log(unindexedFks.rows);
      }
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("DB audit failed:", err);
  process.exit(1);
});
