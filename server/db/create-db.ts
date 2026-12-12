/**
 * Creates the databases named in DATABASE_URL (and TEST_DATABASE_URL, if set) when they don't exist yet.
 * Usage: npm run db:create
 */
import "dotenv/config";
import pg from "pg";

async function ensureDatabase(url: string) {
  const target = new URL(url);
  const name = decodeURIComponent(target.pathname.slice(1));
  if (!/^[a-zA-Z0-9_]+$/.test(name)) throw new Error(`Unsupported database name: ${name}`);
  const admin = new URL(url);
  admin.pathname = "/postgres";
  const client = new pg.Client({ connectionString: admin.toString() });
  await client.connect();
  try {
    const { rowCount } = await client.query("select 1 from pg_database where datname = $1", [name]);
    if (rowCount) {
      console.warn(`Database "${name}" already exists.`);
    } else {
      await client.query(`create database "${name}"`);
      console.warn(`Created database "${name}".`);
    }
  } finally {
    await client.end();
  }
}

async function main() {
  const urls = [process.env.DATABASE_URL, process.env.TEST_DATABASE_URL].filter((u): u is string => !!u);
  if (urls.length === 0) throw new Error("DATABASE_URL is not set (see .env.example)");
  for (const url of urls) await ensureDatabase(url);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
