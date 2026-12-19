import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET() {
  try {
    const prisma = await getDb();
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ ok: true, database: "neon-postgresql" });
  } catch (err) {
    console.error("DB health check failed:", err);
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
