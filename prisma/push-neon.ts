import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { createNeonPool } from "../src/lib/db";

function loadEnvFile() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

async function main() {
  loadEnvFile();
  const conn = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!conn) throw new Error("DIRECT_URL / DATABASE_URL missing in .env");

  console.log("Generating SQL DDL from prisma/schema.prisma...");
  const sql = execSync(
    "npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script",
    { encoding: "utf8" }
  );

  const sqlPath = path.resolve(process.cwd(), "prisma", "init.sql");
  fs.writeFileSync(sqlPath, sql, "utf8");

  console.log("Connecting to Neon PostgreSQL (strict TLS + SNI)...");
  const pool = await createNeonPool(conn);
  try {
    const client = await pool.connect();
    try {
      const check = await client.query<{ count: string }>(
        "SELECT count(*)::text AS count FROM information_schema.tables WHERE table_schema = 'public'"
      );
      if (Number(check.rows[0]?.count ?? 0) > 0) {
        console.log(`Schema already has ${check.rows[0].count} public table(s). Skipping init DDL.`);
      } else {
        await client.query("BEGIN");
        try {
          await client.query(sql);
          await client.query("COMMIT");
          console.log("Prisma schema pushed successfully to Neon PostgreSQL!");
        } catch (err) {
          await client.query("ROLLBACK");
          throw err;
        }
      }

      const verify = await client.query<{ table_name: string }>(
        "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name"
      );
      console.log(`Tables in Neon (${verify.rows.length}): ${verify.rows.map((r) => r.table_name).join(", ")}`);
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Push failed:", err);
  process.exit(1);
});
