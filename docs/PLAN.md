# ScholarFolio app: build plan

## Current status

The standalone app, PostgreSQL schema, sample dataset, responsive public pages, member/admin CRUD, CSV import/export, statistics, PWA support, and focused unit/database/browser tests are implemented. The optional hosted sample with a nightly reset is not configured; local sample data is available through the commands below.

Design: [HLD.md](HLD.md) and [LLD.md](LLD.md).

## 1. Please check these first

These are my defaults. Change any of them before the build starts.

| # | Topic | Default |
|---|---|---|
| 1 | Faculty page | One page: details, bio, interests, links (LinkedIn, Bio page, Google Scholar, ORCID, Scopus), other info (Education, Experience, Awards, Courses taught, Memberships), then the two tabs. Any other link or section can be added by typing its name |
| 2 | School and department | Two levels: a school, and one department or centre in it. Each person belongs to one place |
| 3 | Publication or project | One form and one table. The classification decides the tab on the faculty page |
| 4 | People on it | The same for both: in order, each with an optional role such as Corresponding Author or Principal Investigator. Added by college email or username, and it then shows on every linked person's page by itself |
| 5 | Approval | None. It shows as soon as it is saved |
| 6 | Who can add and edit | New faculty are added by an admin. A faculty page is edited by that person and admins. A publication or project is edited by anyone linked on it, and admins |
| 7 | Types of publication | Journal Article, Conference Paper, Conference Proceedings, Book Chapter, Book, Patent, Thesis, Report, Preprint, Magazine Article. A new one can be typed |
| 8 | Project fields | Type (Sponsored, Consultancy, Internal), start and end year, funded by. The amount is not kept |
| 9 | People from outside | Plain text, not clickable |
| 10 | Scholars and students | Get a page too, so they are clickable. A member can add a missing one while adding a publication or project. The main page lists only faculty |
| 11 | Counting | Once for the institute, once for each school and once for each department or centre involved. A project counts in its start year |
| 12 | Import and export | CSV files, which open in Excel |

## 2. Build steps

| Step | Build | Done when |
|---|---|---|
| 1. Setup | Next.js app, local Postgres through npm, tables, sample data, "view as" picker | The app starts with sample data, and a member cannot open an admin page |
| 2. Public pages | Main page, person page with links, other info and two tabs, publication and project pages, full lists, search | Person to publication to co-author to their project works. People from outside are plain text |
| 3. Adding | One form for both, people by email with order and role, DOI lookup, same-one check, "Not mine" | One publication and one project, each added with two college emails, show on both pages in the right tab, with the same order and roles as typed. The same DOI again is refused |
| 4. People and access | Add new faculty, edit my page, people list, add a student co-author while adding an item, access, log | An admin adds a new faculty member, who signs in and adds a LinkedIn link and an "Awards" section. A member cannot add faculty or edit someone else's page |
| 5. Statistics and CSV | Counts, download, import | Counts match a hand-worked example. A file with one unknown email saves nothing |
| 6. Online sample | Vercel and Neon, nightly reset | The public link works on a phone and a computer |
| 7. Real login | College SSO | Real accounts sign in, and members can edit their own page |

I stop after each step so you can check it.

## 3. Tests

| Kind | Covers |
|---|---|
| Rules | What each kind of entry in the people box does, DOI forms, citations, who may edit what |
| Database | The design checks listed in the LLD, plus import saving all or nothing |
| Click-through | Add a publication and a project and see them on both people's pages; "Not mine"; the navigation loop; phone size |

Crossref is replaced by saved answers in tests, so they do not depend on the internet.

## 4. Sample data

One invented college:

| Item | Amount |
|---|---|
| People | 40 faculty in 3 schools with 5 departments and 2 centres, 10 scholars, 10 students |
| Publications | 150, across all types and 10 years |
| Projects | 30, running and finished |
| Special cases | Two people with the same name, a former faculty member, a person with two roles, someone with no projects, people from outside |

All names, publications and projects are invented, and links such as LinkedIn go to `example.com`, so nothing wrong is shown about real people.

## 5. Going online (free sample)

1. You create two free accounts: Vercel and Neon.
2. I create the database in Singapore, load the tables and sample data, and set the secret settings.
3. I deploy, then test the public link.
4. A nightly job resets the sample data.

Each app gets its own Vercel project and its own Neon database. The Neon free plan gives each project 1 GB of data, 5 GB of files and about 400 active hours a month.

## 6. What I need from you

| When | What |
|---|---|
| Now | Your changes to section 1 |
| Step 6 | Vercel and Neon accounts |
| Step 7 | Which SSO the college uses, and its client ID and secret. Put these in the settings file, not in chat |
| Real use | People list as CSV with college emails, and any existing list of publications and projects |
