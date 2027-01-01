# ScholarFolio

A standalone responsive faculty-profile and research-tracking app. Profiles, publications and projects live in PostgreSQL; a linked person automatically sees the item in the correct tab on their profile. The sample data is fictional.

## Install and run locally

Install Node.js 22.18 or newer (includes npm). From GitHub, clone the repository and enter its folder. If you already have the files, skip the clone and enter `scholarfolio`.

```powershell
git clone https://github.com/dharaneishvc/scholarfolio.git
cd scholarfolio
```

With `DATABASE_URL` unset or empty, run:

```powershell
npm ci
npm run dev
```

The first run creates a local PostgreSQL database in `.data/pg`, applies migrations, and loads the sample. No separate database installation or backend process is needed. Open <http://localhost:3001>. CourseMap uses port 3000, so both can run at once. Press `Ctrl+C` to stop the app and its local database. If Windows PowerShell blocks `npm.ps1`, use `npm.cmd` in place of `npm`.

### Moving the app to GitHub

Publish this folder as its own repository. Keep `package-lock.json` (`npm ci` uses it), `.env.example`, and the `db` folder (migrations and sample data). The included `.gitignore` excludes `node_modules`, `.next`, `.data`, and `.env.local`; do not force-add them. A fresh clone gets fresh sample data, not your saved local edits. Back up any data you want to move separately. GitHub can store the code, but GitHub Pages cannot run the Next.js server or PostgreSQL.

### Sample site

On the sample site, open **Sign in** and use **View as**. There is no password:

- `admin@sample.edu` — administrator
- `meera.nair@sample.edu` — administrator with a faculty page
- `asha.menon@sample.edu` — member with a populated faculty profile
- `karthik.s@students.sample.edu` — student member
- `viewer@sample.edu` — viewer: not on the access list, so read-only

Use **Switch** in the sample banner to change roles. **Help** (top right and in the footer) is a short guide for first-time users. The account menu (top right) shows your level; **Your access** lists the levels and the admins to ask. Do not use the sample credentials after setting up a real institution.

Use **Add research** to enter a publication or project. You start as its first person. Later, only an admin or someone linked on it can edit it, so whoever added it loses edit access if they are not on it. Administrators use **Manage site → People** to create or edit profiles. Choose a **School** first, then a **Department / centre**. Select **No school** for an independent department or centre. To create one, choose **Add new** in the appropriate dropdown, enter its name, and save the profile. It then becomes available to select.

The faculty directory, publication list, project list and admin people list all have separate **School** and **Department / centre** filters. Selecting a school narrows the department or centre choices; **All schools** lets you filter across schools by department name.

To reset a disposable sample database, run `npm run db -- seed`. This deletes the app's existing data and replaces it with the sample. **Never run it against a real database.**

## Connect to a real PostgreSQL database

No application code changes are required. Run the following in the `scholarfolio` folder:

1. **Provision the database.** Create an empty, dedicated database such as `scholarfolio` on PostgreSQL 15 or newer. It can share a PostgreSQL server with CourseMap, but give each app its own database. Use your provider's console or have a database administrator run `CREATE DATABASE scholarfolio OWNER research_app;` after creating the `research_app` login. The migration enables `pg_trgm` for search; if your provider restricts this, ask the administrator to enable it in the target database first.
2. **Configure the app.** Copy [.env.example](.env.example) to `.env.local` if the file doesn't already exist. Fill in `DATABASE_URL` and a unique, random `AUTH_SECRET` of at least 32 characters. On a hosting platform you can set these as environment variables instead; variables already set in the shell take precedence over the file. Never commit `.env.local`.

   ```dotenv
   DATABASE_URL=postgresql://research_app:ENCODED_PASSWORD@db.example.org:5432/scholarfolio
   AUTH_SECRET=
   ```

   Generate `AUTH_SECRET` with `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"` and keep the result private. Use your provider's TLS-enabled connection string where required and URL-encode special characters in the username or password. Use a direct database connection or session pooling for migrations, not a transaction-pooled URL.
3. **Turn off sample mode.** In [institute/institute.json](institute/institute.json), set `"sample": false` before starting the app against the real database. Set your institution's name, logo, and `emailDomains` (include the faculty and student domains you accept) as described in [institute/README.md](institute/README.md). For admin and member sign-in, fill in `SSO_ISSUER`, `SSO_CLIENT_ID`, `SSO_CLIENT_SECRET` and `APP_URL` (the site origin, e.g. `https://research.college.edu`). Register `<APP_URL>/auth/callback` with the institution's OpenID Connect provider. `CROSSREF_CONTACT_EMAIL` is optional and identifies DOI lookups to Crossref.
4. **Run the DDL first, then grant the first admin access.** Confirm `DATABASE_URL` points to the target database; if it is empty, `npm run db` uses the built-in database instead. Run these in order, stopping if a command fails:

   ```powershell
   npm ci
   npm run db -- migrate
   npm run db -- admin you@college.edu
   ```

   `migrate` runs [db/migrations/001_schema.sql](db/migrations/001_schema.sql) first. It applies pending SQL files in filename order, records them in `schema_migrations`, and skips them on repeat runs. Do not paste the migration into a SQL editor first; that bypasses the migration history. The `admin` command adds an access record, not a password or public profile. Everyone else is a viewer. Replace `you@college.edu` with the email returned by your SSO provider. **Skip `seed` on a real database.**
5. **Start the app.** For local development against your database, run `npm run dev` and open <http://localhost:3001>. For production, build then start:

   ```powershell
   npm run build
   npm start -- --port 3001
   ```

   Serve the production site over HTTPS. On a host that assigns `PORT`, run `npm start` without `--port`. Sign in with the first admin to verify access. To load existing data, use **Manage site → Import / export**: download the CSVs for the expected columns, then import people before research so you can link institute authors.

   CSV exports can be edited and imported again, but they are not backups: photos, bios and other information are not in them. Use PostgreSQL backups for a complete restore.

On upgrades, back up the database, run `npm run db -- migrate` with the new release, then build and restart the app. To verify that every file in `db/migrations` was applied, run this in the target database:

```sql
SELECT name FROM schema_migrations ORDER BY name;
```

## Free hosting: Vercel + Neon

GitHub Pages can't run this app: it needs a server and a database. For a free demo site:

1. **Database:** sign up at [neon.tech](https://neon.tech), create a project, and open **Connect**. Copy two connection strings: the **direct** one (for setup) and the **pooled** one (its host has `-pooler`, for the app).
2. **Create the tables and sample data** from this folder on your computer, with the direct string:

   ```powershell
   npm ci
   $env:DATABASE_URL = "postgresql://...direct string...?sslmode=require"
   npm run db -- migrate
   npm run db -- seed            # sample data; skip on a real site
   Remove-Item Env:DATABASE_URL
   ```

3. **App:** on [vercel.com](https://vercel.com) choose **Add New → Project** and import this GitHub repo (Next.js is detected). Add these **Environment Variables**, then **Deploy**:

   | Name | Value |
   | --- | --- |
   | `DATABASE_URL` | the pooled string |
   | `DB_POOL_MAX` | `1` |
   | `AUTH_SECRET` | 32+ random characters: `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"` |
   | `APP_URL` | `https://<project>.vercel.app` (optional; set it after the first deploy) |

   Every push to `main` redeploys.

Limits: Vercel's free plan is for non-commercial use and caps uploads at 4.5 MB, so keep CSV imports under about 4 MB there. Neon's free database sleeps when idle, so the first visit after a break takes a few seconds. For real college use, follow the section above on a paid plan or the college's own server.

## Checks

```powershell
npm run check
npm run build
npm run test:e2e
```

`npm run test:e2e` builds the app, then tests that build on port 3101 with its own temporary database, at desktop, tablet and phone sizes. The first time, run `npx playwright install chromium`.

## Scope

This app is separate from CourseMap and the parked private placement tracker. An online hosted sample with a nightly reset is not included.
