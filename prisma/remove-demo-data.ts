import fs from "node:fs";
import path from "node:path";
import { createNeonPool } from "../src/lib/db";
import { DEMO_PROPERTIES } from "../src/data/demo-properties";
import { DEMO_OWNERS, DEMO_STUDENTS } from "../src/data/demo-users";
import { DEMO_ENQUIRIES, DEMO_REPORTS, DEMO_NOTIFICATIONS } from "../src/data/demo-enquiries";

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

/**
 * Safely deletes ONLY confirmed seeded demo records from Neon PostgreSQL.
 * Strictly preserves real Supabase Auth users, real owners, real properties,
 * and Coimbatore reference catalogs (locations & colleges).
 */
async function main() {
  loadEnv();
  const demoPropIds = DEMO_PROPERTIES.map((p) => p.id);
  const demoOwnerIds = DEMO_OWNERS.map((o) => o.id);
  const demoStudentIds = DEMO_STUDENTS.map((s) => s.id);
  const demoEnquiryIds = DEMO_ENQUIRIES.map((e) => e.id);
  const demoReportIds = DEMO_REPORTS.map((r) => r.id);
  const demoNotifIds = DEMO_NOTIFICATIONS.map((n) => n.id);

  const pool = await createNeonPool(process.env.DIRECT_URL ?? process.env.DATABASE_URL);
  try {
    const c = await pool.connect();
    try {
      await c.query("BEGIN");
      try {
        const dRep = await c.query(`DELETE FROM listing_reports WHERE id = ANY($1::text[])`, [demoReportIds]);
        const dEnq = await c.query(`DELETE FROM enquiries WHERE id = ANY($1::text[])`, [demoEnquiryIds]);
        const dNotif = await c.query(`DELETE FROM notifications WHERE id = ANY($1::text[])`, [demoNotifIds]);
        const dSaved = await c.query(`DELETE FROM saved_properties WHERE student_id = ANY($1::text[])`, [demoStudentIds]);
        const dProp = await c.query(`DELETE FROM properties WHERE id = ANY($1::text[])`, [demoPropIds]);
        const dOwn = await c.query(`DELETE FROM owners WHERE id = ANY($1::text[])`, [demoOwnerIds]);
        const dStu = await c.query(`DELETE FROM students WHERE id = ANY($1::text[])`, [demoStudentIds]);

        console.log("DELETED:", {
          reports: dRep.rowCount,
          enquiries: dEnq.rowCount,
          notifications: dNotif.rowCount,
          saved: dSaved.rowCount,
          properties: dProp.rowCount,
          owners: dOwn.rowCount,
          students: dStu.rowCount,
        });

        await c.query("COMMIT");
      } catch (err) {
        await c.query("ROLLBACK");
        throw err;
      }

      const after = await c.query(`
        SELECT
          (SELECT count(*)::int FROM properties) AS properties,
          (SELECT count(*)::int FROM owners) AS owners,
          (SELECT count(*)::int FROM students) AS students,
          (SELECT count(*)::int FROM enquiries) AS enquiries,
          (SELECT count(*)::int FROM listing_reports) AS reports,
          (SELECT count(*)::int FROM reviews) AS reviews,
          (SELECT count(*)::int FROM saved_properties) AS saved,
          (SELECT count(*)::int FROM notifications) AS notifications,
          (SELECT count(*)::int FROM locations) AS locations,
          (SELECT count(*)::int FROM colleges) AS colleges
      `);
      console.log("REMAINING_COUNTS:", after.rows[0]);

      const keptStudents = await c.query(`SELECT id, name FROM students ORDER BY joined_at ASC`);
      console.log("PRESERVED_STUDENTS:", keptStudents.rows);
    } finally {
      c.release();
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Cleanup failed:", err);
  process.exit(1);
});
