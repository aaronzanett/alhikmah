import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { env } from "../env";
import * as schema from "./schema";

// One pool per process. On Vercel each function instance keeps only a few short-lived connections (use the
// provider's pooled connection string there); a single local server keeps up to 10.
const serverless = Boolean(process.env.VERCEL);
export const pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: serverless ? 3 : 10, idleTimeoutMillis: serverless ? 5_000 : 30_000 });
export const db = drizzle(pool, { schema });
export type Db = typeof db;
