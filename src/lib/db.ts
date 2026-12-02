import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { connection } from "next/server";
import pg from "pg";

export type Query = (text: string, params?: unknown[]) => Promise<Record<string, unknown>[]>;

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
const onVercel = process.env.VERCEL === "1";
const globalForDb = globalThis as unknown as { peladaDb?: Promise<PGlite> };

let pool: pg.Pool | undefined;

function requireDatabase(): void {
  if (onVercel && databaseUrl === "") {
    throw new Error(
      "Falta o banco. Na Vercel, em Storage, adiciona o Postgres (Neon) para criar a variável DATABASE_URL e faz um novo deploy.",
    );
  }
}

async function startLocal(): Promise<PGlite> {
  const db = new PGlite();
  const files = (await readdir("migrations").catch(() => []))
    .filter((file) => file.endsWith(".sql"))
    .sort();
  for (const file of files) {
    const sqlFile = await readFile(`migrations/${file}`, "utf8");
    for (const statement of sqlFile
      .split(";")
      .map((part) => part.trim())
      .filter((part) => part.length > 0)) {
      await db.exec(`${statement};`);
    }
  }
  return db;
}

function localDb(): Promise<PGlite> {
  globalForDb.peladaDb ??= startLocal().catch((error: unknown) => {
    globalForDb.peladaDb = undefined;
    throw error;
  });
  return globalForDb.peladaDb;
}

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  await connection();
  requireDatabase();
  if (databaseUrl !== "") {
    pool ??= new pg.Pool({
      connectionString: databaseUrl,
      max: onVercel ? 1 : 5,
      idleTimeoutMillis: onVercel ? 5_000 : 30_000,
      connectionTimeoutMillis: 8_000,
    });
    return (await pool.query(text, params)).rows as T[];
  }
  const db = await localDb();
  return (await db.query<T>(text, params)).rows;
}

export async function tx<T>(fn: (query: Query) => Promise<T>): Promise<T> {
  await connection();
  requireDatabase();
  if (databaseUrl !== "") {
    pool ??= new pg.Pool({
      connectionString: databaseUrl,
      max: onVercel ? 1 : 5,
      idleTimeoutMillis: onVercel ? 5_000 : 30_000,
      connectionTimeoutMillis: 8_000,
    });
    const client = await pool.connect();
    try {
      await client.query("begin");
      const result = await fn(async (text, params = []) => {
        return (await client.query(text, params)).rows as Record<string, unknown>[];
      });
      await client.query("commit");
      return result;
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
  }

  const db = await localDb();
  return db.transaction(async (transaction) => {
    return fn(async (text, params = []) => {
      return (await transaction.query<Record<string, unknown>>(text, params)).rows;
    });
  });
}
