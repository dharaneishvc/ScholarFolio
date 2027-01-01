# ScholarFolio app: high-level design (HLD)

Read this first. Then [LLD.md](LLD.md) for the build details, [PLAN.md](PLAN.md) for the steps, and [001_schema.sql](../db/migrations/001_schema.sql) and the later migrations for the tables.

## 1. What it does

Two kinds of pages: people, and their research.

- **Each faculty member has one page with everything:** photo, designation, qualification, bio, links such as LinkedIn, other info, and two tabs, **Publications** and **Projects**.
- **Each publication or project has its own page:** title, people, abstract and other details. People from the institute are clickable there and lead to their own page.

**Everything is added once, with the same form.** Choose the classification, Publication or Project, and add each person from the institute by their college email or username. It then shows on every one of those people's pages by itself, in the right tab.

It works for any institute. Schools, departments, centres, people, publications and projects are all data that the college enters.

## 2. Who uses it

| User | Can do | Login |
|---|---|---|
| Viewer: anyone not on the access list, signed in or not | View people, publications, projects and statistics | Not needed |
| Member (faculty, scholar, student) | Edit own page, add publications and projects, edit those they are linked on | SSO |
| Admin | Everything: add new faculty, edit any page, publication or project, import, access | SSO |

## 3. Version 1

**Included**
- Main page: all faculty as links, grouped by school, then by department or centre
- Person page: photo, designation, school and department, qualification, email, bio, interests, co-workers, and the two tabs
- Links on that page: LinkedIn, their bio page on another site, Google Scholar, ORCID, Scopus, or any other
- Other info on that page: education, experience, awards, courses taught, memberships, or any other
- Publication page: people in order with their roles, abstract, type, venue, year, DOI, other details, copy citation
- Project page: people in order with their roles, abstract, type, start and end year, funded by
- One form for both. People are added by email or username. A DOI fills in a publication
- New faculty added by an admin, one at a time or from a CSV file
- Warning when the same one is added again
- Statistics by year, type, school and department
- A Help page (`/help`) for first-time users, linked from the header and footer
- CSV import and export

**Not included:** approval before something is shown, project amounts, linking a publication to the project it came from, automatic citation counts.

## 4. How it is built

There is no separate backend. One Next.js app shows the pages, and its server code reads and writes the database.

```mermaid
flowchart LR
  A["Anyone"] --> P
  M["Member / Admin"] -- "SSO" --> P
  subgraph APP["One Next.js app"]
    P["Pages"] --> S["Server code<br/>queries, saves, checks"]
  end
  S --> D[("Postgres<br/>data and small photos")]
  S -- "DOI" --> X["Crossref<br/>free publication lookup"]
```

| Part | Choice | Why |
|---|---|---|
| Pages and server code | Next.js, React, TypeScript, Tailwind | One project to build and host |
| Database | Postgres | People and their research are links between things |
| Database access | Plain SQL through `pg` | The queries in the LLD show the idea; the real ones are in `src/server`. No second copy of the tables |
| Login | SSO (OpenID Connect) through `openid-client` | No passwords stored; the sign-in lives in a signed cookie |
| Phone | Installable web app | "Add to home screen" on Android and iPhone; no app store |
| Institute name, logo, email domains | Files in `institute/` | Changed once when deploying to a college; no table |
| Publication lookup | Crossref | Free, needs no account |
| Tests | Vitest, Playwright | Rules and full click-through flows |

## 5. Main data

```mermaid
erDiagram
  RESEARCH ||--o{ RESEARCH_PERSON : "has people in order"
  PERSON |o--o{ RESEARCH_PERSON : "is linked as"
```

- **`person`** is a page: anyone from the institute who can be on a publication or project. Their links and other info are simple lists on the same row.
- **`research`** is a page: one row per publication or project, never copied per person. Its classification decides the tab.
- **`research_person`** is the link, with the order and the role. If it points to a person, the name is clickable and the entry shows on their page. If not, it is plain text.

**Where a person belongs.** Two levels: a school, and one department or centre in it. Each person belongs to one place. Either level can be left empty, but a faculty member needs at least one.

| School | Department or centre | When |
|---|---|---|
| School of Computing | Computer Science | The usual case |
| School of Computing | Centre for AI | A centre instead of a department |
| School of Business | none | A school without departments |
| none | Physics | A college without schools |

A second role, such as "Director, Centre for AI", goes in the designation.

One publication, three authors:

| Order | What was typed | Role | Stored as | On its page |
|---|---|---|---|---|
| 1 | `asha@college.edu` | Corresponding Author | link to Dr. Asha Vinodini Menon | Clickable |
| 2 | `ravi` | none | link to Ravi Nair | Clickable |
| 3 | Lena Fischer | none | plain name | Plain text |

It now shows in the Publications tab of Asha and of Ravi. A project works the same way, in the Projects tab.

**Same form, a few different fields**

| Field | Publication | Project |
|---|---|---|
| Title, abstract, link | Same | Same |
| People | In order, by email, username or name, each with an optional role | Same |
| Roles to pick from | Corresponding Author, Co-Author, Editor | Principal Investigator, Co-Investigator |
| Type | Journal Article, Conference Paper, Conference Proceedings, Book Chapter, Book, Patent, Thesis, Report, Preprint, Magazine Article | Sponsored, Consultancy, Internal |
| Year | Year published | Start and end year |
| Only here | Journal, conference or book name; DOI | Funded by |

Type and role are dropdowns. If one is missing, type it in, and it is in the dropdown from then on.

## 6. Main flows

**Adding**

```mermaid
flowchart LR
  A["Choose Publication<br/>or Project"] --> B["Fill the details<br/>(a DOI can do it)"]
  B --> C["Add people by<br/>email or username"]
  C --> D["Save"]
  D --> E["Its own page"]
  D --> F["Asha's page,<br/>right tab"]
  D --> G["Ravi's page,<br/>right tab"]
```

**Moving around**

```mermaid
flowchart LR
  D["Main page"] --> P["Person"]
  P -- "Publications tab" --> W["Publication"]
  P -- "Projects tab" --> J["Project"]
  W -- "author from the institute" --> P2["Another person"]
  J -- "person from the institute" --> P2
```

## 7. Main screens

**Main page.** Everyone is visible. Each name is a link.

```
Sample Institute                      Search people, publications, projects [         ]
------------------------------------------------------------------------------------
SCHOOL OF COMPUTING
  Centre for AI
    Dr. Meera Das             Assistant Professor
  Computer Science
    Dr. Asha Vinodini Menon   Professor | Director, Centre for AI   2 publications   1 project
    Ravi Nair                 Assistant Professor                   2 publications   1 project
SCHOOL OF ENGINEERING
  Electronics
    Dr. John K. Mathew        Associate Professor                   1 publication
```

**Person page.** One page with everything. It opens on the Publications tab.

```
[photo]  Dr. Asha Vinodini Menon
         Professor | Director, Centre for AI
         School of Computing / Computer Science >
         Ph.D.   asha@college.edu
         LinkedIn >   Bio page >   Google Scholar >   ORCID >
------------------------------------------------------------------------------------
About        Works on low power sensors and machine learning for farming.
Interests    sensor networks, machine learning
Education    Ph.D., Sample University, 2010
Awards       Best Teacher Award, 2022
------------------------------------------------------------------------------------
[ Publications (2) ]     Projects (1)                                          + Add
------------------------------------------------------------------------------------
All (2)   Journal Article (1)   Conference Paper (1)

2024  A Study of Low Power Sensor Networks         Journal Article     Corresponding Author
2023  Deep Learning for Crop Disease Detection     Conference Paper
------------------------------------------------------------------------------------
Works with:  Ravi Nair (3)   Dr. John K. Mathew (1)
```

**The same page, Projects tab**

```
  Publications (2)     [ Projects (1) ]                                        + Add
------------------------------------------------------------------------------------
2023 - 2026  Flood Warning with Low Cost Sensors   Sponsored           Principal Investigator
```

**Adding a new faculty member, admin only**

```
College email          [ meera@college.edu       ]
Name                   [ Dr. Meera Das           ]
Type                   [ Faculty               v ]
Designation            [ Assistant Professor     ]
School                 [ School of Computing   v ]
Department or centre   [ Centre for AI         v ]        [ Add ]
```

The department or centre list shows those of the chosen school. Their page exists at once. They can then sign in and fill in the rest.

**Editing your own page, the two lists**

```
Links
  [ LinkedIn         v ]  [ https://www.linkedin.com/in/...              ]   x
  [ Bio page         v ]  [ https://college.edu/asha                     ]   x
  [ Google Scholar   v ]  [ https://scholar.google.com/...               ]   x
  [ ORCID            v ]  [ https://orcid.org/...                        ]   x
  + Add link
Other info
  [ Education        v ]  [ Ph.D., Sample University, 2010               ]   x
  [ Awards           v ]  [ Best Teacher Award, 2022                     ]   x
  + Add section
```

The names on the left are dropdowns. If one is missing, type it in. Anything left empty is not shown.

**The form for a publication or project**

```
Classification   (o) Publication    ( ) Project
DOI              [ 10.1000/abc.1             ]   Fill from DOI
Title            [ A Study of Low Power Sensor Networks                          ]
Type             [ Journal Article         v ]   Year  [ 2024 ]
Published in     [ Journal of Sensor Systems ]
People, in order                                             Role, optional
  1  [ asha@college.edu     ]   Dr. Asha Vinodini Menon    [ Corresponding Author  v ]   x
  2  [ ravi                 ]   Ravi Nair                  [                       v ]   x
  3  [ Lena Fischer         ]   not from the institute     [                       v ]   x
  + Add person
Abstract         [ ...                                                           ]
```

With Project chosen, "DOI" and "Published in" are replaced by "End year" and "Funded by". The people part is the same; only the roles to pick from differ.

**Publication page**

```
A Study of Low Power Sensor Networks
Dr. Asha Vinodini Menon > (Corresponding Author)    Ravi Nair >    Lena Fischer
Journal Article  |  2024  |  Journal of Sensor Systems, vol. 12, pp. 101-115
DOI 10.1000/abc.1
------------------------------------------------------------------------------------
Abstract
...
Copy citation:  IEEE | APA | BibTeX
```

**Project page**

```
Flood Warning with Low Cost Sensors
Dr. Asha Vinodini Menon > (Principal Investigator)    Ravi Nair > (Co-Investigator)
Sponsored  |  2023 - 2026  |  Funded by Sample Science Fund
------------------------------------------------------------------------------------
Abstract
...
```

## 8. Security and privacy

- Viewing needs no login. Every save checks who the person is on the server.
- Anyone with a college account can sign in. Only people on the access list can edit; everyone else is a viewer ([LLD 7.11](LLD.md#711-login-and-permission-check)).
- A member can change only their own page, and the publications and projects they are linked on.
- Someone linked by mistake can click "Not mine", and it leaves their page, unless no one else from the institute would be left on it.
- Email, links and other info are shown only if the person fills them in.
- Links must be web addresses, and text is shown without any code in it, so nobody can put a script on a page.
- Every change is logged with before and after, so it can be traced and undone.

## 9. Hosting

| | Online sample | Real use |
|---|---|---|
| App | Vercel free plan | Vercel paid plan or college server |
| Database and photos | Neon free plan | Neon paid plan or college server |
| Data | Invented people, publications and projects, reset every night | Real data |
| Login | "View as" picker | College SSO |

Vercel's free plan is for personal or non-commercial use only. Check that before official use.

## 10. Decisions

| Decision | Why | What we give up |
|---|---|---|
| Publications and projects in one table | Same people, same form, same page | A few columns are used by only one of them |
| People are linked by email or username | Exact, no guessing between two people with similar names | Whoever adds it must know who the others are; searching by name helps |
| It shows at once, with no approval | Simple, and the people on it can correct it | An admin does not check each one first |
| One row per publication or project | Fix it once and every page is right | A check for the same one is needed when adding |
| Links and other info are free lists on the person | Anything can be added without changing the app | Two people may name the same section differently; the dropdown keeps this rare |
| School and department are plain text on the person | No extra tables; renaming one changes everyone in it at once | If someone moves, their older work counts for the new place |
