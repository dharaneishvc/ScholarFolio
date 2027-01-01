// npm run db -- migrate | seed | admin you@college.edu
//   migrate  apply new files in db/migrations
//   seed     empty every table and load the invented sample (only when institute.json has "sample": true)
//   admin    give admin access to one username, for the first sign-in on a real site
import pg from "pg";
import { institute, loadEnv, migrate, startLocalDb } from "../db/tools.ts";
import { loadSample } from "../db/sample.ts";

loadEnv();
const [command, arg] = process.argv.slice(2);
if (!["migrate", "seed", "admin"].includes(command)) {
  console.log("Use: npm run db -- migrate | seed | admin you@college.edu");
  process.exit(1);
}

let local: Awaited<ReturnType<typeof startLocalDb>> | undefined;
if (!process.env.DATABASE_URL) {
  local = await startLocalDb();
  process.env.DATABASE_URL = local.url;
}
const url = process.env.DATABASE_URL;

try {
  await migrate(url);
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    if (command === "seed") {
      if (!institute().sample) throw new Error('institute.json has "sample": false. The sample is never loaded into a real site.');
      await loadSample(client);
      console.log("Sample data loaded");
    } else if (command === "admin") {
      const username = (arg ?? "").trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(username)) throw new Error("Give an email: npm run db -- admin you@college.edu");
      await client.query(
        `insert into access (username, level) values ($1, 'admin')
         on conflict (username) do update set level = 'admin'`, [username]);
      console.log(`${username} is now an admin`);
    }
  } finally {
    await client.end();
  }
} catch (e) {
  console.error((e as Error).message);
  process.exitCode = 1;
} finally {
  if (local) await local.server.stop();
}
