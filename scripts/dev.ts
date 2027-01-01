// npm run dev / npm run start:local
// Uses DATABASE_URL if it is set (your own Postgres). Otherwise starts the built-in one in .data/pg.
// Then applies migrations, loads the sample on an empty database (sample sites only) and starts Next.js.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { appendFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";
import { institute, loadEnv, migrate, root, startLocalDb } from "../db/tools.ts";
import { loadSample } from "../db/sample.ts";

loadEnv();
const mode = process.argv[2] === "start" ? "start" : "dev";

if (!process.env.AUTH_SECRET) {
  const secret = randomBytes(32).toString("base64url");
  appendFileSync(join(root, ".env.local"), `${existsSync(join(root, ".env.local")) ? "\n" : ""}AUTH_SECRET=${secret}\n`);
  process.env.AUTH_SECRET = secret;
  console.log("Created AUTH_SECRET in .env.local");
}

// 3000 is left for the Course app, so both can run at once.
process.env.PORT ||= "3001";

let local: Awaited<ReturnType<typeof startLocalDb>> | undefined;
if (!process.env.DATABASE_URL) {
  local = await startLocalDb();
  process.env.DATABASE_URL = local.url;
  console.log(`Built-in Postgres running: ${local.url}`);
}

await migrate(process.env.DATABASE_URL);
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const empty = (await client.query("select not exists (select 1 from person) and not exists (select 1 from access) as empty")).rows[0].empty;
if (empty && institute().sample) {
  await loadSample(client);
  console.log("Loaded the sample data");
} else if (empty) {
  console.log("The database is empty. Add the first admin: npm run db -- admin you@college.edu");
}
await client.end();

const next = spawn(process.execPath, [join(root, "node_modules", "next", "dist", "bin", "next"), mode], { stdio: "inherit", env: process.env });
let stopping = false;
async function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  next.kill();
  if (local) await local.server.stop().catch(() => {});
  process.exit(code);
}
next.on("exit", (code) => stop(code ?? 0));
process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());
