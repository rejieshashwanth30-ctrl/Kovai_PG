import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET() {
  try {
    const prisma = await getDb();
    await prisma.$queryRaw`SELECT 1`;
    await prisma.location.findFirst({ select: { id: true } });

    return NextResponse.json(
      { ok: true },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    const e = err as { code?: string; name?: string };
    console.error("DB health check failed:", e?.code ?? e?.name ?? "ERROR");
    return NextResponse.json(
      { ok: false },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
