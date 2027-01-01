import pg from "pg";

// numeric and bigint come back as numbers. Credits, durations and counts are small.
pg.types.setTypeParser(1700, (v) => Number(v));
pg.types.setTypeParser(20, (v) => Number(v));

export type Db = pg.Pool | pg.PoolClient;

const g = globalThis as unknown as { __pool?: pg.Pool };

export function pool(): pg.Pool {
  if (!g.__pool) {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set. Start the app with `npm run dev`.");
    g.__pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: Number(process.env.DB_POOL_MAX ?? 5) });
    g.__pool.on("error", (e) => console.error("Postgres pool error", e));
  }
  return g.__pool;
}

/** Postgres text cannot hold a NUL. Dropping it makes a made-up address find nothing instead of failing. */
const noNul = (v: unknown): unknown => typeof v === "string" ? v.replaceAll("\0", "") : Array.isArray(v) ? v.map(noNul) : v;

export async function rows<T>(sql: string, params: unknown[] = [], db: Db = pool()): Promise<T[]> {
  return (await db.query(sql, params.map(noNul))).rows as T[];
}

export async function row<T>(sql: string, params: unknown[] = [], db: Db = pool()): Promise<T | undefined> {
  return (await rows<T>(sql, params, db)).at(0);
}

/** Runs fn in one transaction: everything is saved, or nothing. */
export async function tx<T>(fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const c = await pool().connect();
  try {
    await c.query("begin");
    const out = await fn(c);
    await c.query("commit");
    return out;
  } catch (e) {
    await c.query("rollback").catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}
