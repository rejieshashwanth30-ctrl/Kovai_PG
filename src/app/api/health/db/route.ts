import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET() {
  try {
    const prisma = await getDb();
    await prisma.$queryRaw`SELECT 1`;

    let schemaReady = false;
    let errorCode: string | null = null;
    try {
      await prisma.location.findFirst({ select: { id: true } });
      schemaReady = true;
    } catch (err) {
      const e = err as { code?: string; name?: string };
      errorCode = e?.code ?? e?.name ?? "QUERY_ERROR";
      console.error("DB schema check failed:", errorCode, err instanceof Error ? err.message.slice(0, 200) : "");
    }

    return NextResponse.json(
      { ok: true, database: "neon-postgresql", schemaReady, errorCode },
      { status: schemaReady ? 200 : 503 }
    );
  } catch (err) {
    const e = err as { code?: string; name?: string };
    console.error("DB health check failed:", e?.code ?? e?.name);
    return NextResponse.json(
      { ok: false, errorCode: e?.code ?? e?.name ?? "CONNECTION_ERROR" },
      { status: 503 }
    );
  }
}
