import dns from "node:dns/promises";
import net from "node:net";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const fallbackResolver = new dns.Resolver();
fallbackResolver.setServers(["1.1.1.1", "8.8.8.8"]);

/**
 * Resolves database hostname using OS DNS first.
 * If local router DNS refuses/drops the query (e.g. EREFUSED on some Wi-Fi routers),
 * falls back to public DNS while keeping strict TLS certificate & SNI verification intact.
 */
export async function resolveDbHost(hostname: string): Promise<string> {
  if (net.isIP(hostname) !== 0) return hostname;
  try {
    const res = await dns.lookup(hostname, { family: 4 });
    return res.address;
  } catch {
    const addresses = await fallbackResolver.resolve4(hostname);
    if (!addresses.length) {
      throw new Error(`Could not resolve database host: ${hostname}`);
    }
    return addresses[0];
  }
}

export async function createNeonPool(connectionString = process.env.DATABASE_URL): Promise<Pool> {
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set. Add your Neon PostgreSQL connection string to .env.");
  }
  const parsed = new URL(connectionString);
  const originalHost = parsed.hostname;
  const resolvedIp = await resolveDbHost(originalHost);
  const port = parsed.port ? Number(parsed.port) : 5432;
  const database = parsed.pathname.replace(/^\//, "") || "neondb";
  const user = decodeURIComponent(parsed.username);
  const password = decodeURIComponent(parsed.password);

  return new Pool({
    host: resolvedIp,
    port,
    database,
    user,
    password,
    max: 10,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 15_000,
    ssl: {
      rejectUnauthorized: true,
      servername: originalHost,
    },
  });
}

const globalForPrisma = globalThis as unknown as {
  prismaPromise: Promise<PrismaClient> | undefined;
};

export function getDb(): Promise<PrismaClient> {
  if (globalForPrisma.prismaPromise) return globalForPrisma.prismaPromise;

  const init = (async () => {
    const pool = await createNeonPool(process.env.DATABASE_URL);
    const adapter = new PrismaPg(pool);
    return new PrismaClient({
      adapter,
      log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    });
  })();

  globalForPrisma.prismaPromise = init;
  init.catch(() => {
    // Allow retries on transient connection/DNS failure
    globalForPrisma.prismaPromise = undefined;
  });
  return init;
}
