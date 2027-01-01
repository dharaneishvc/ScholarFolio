# ScholarFolio app: low-level design (LLD)

Everything needed to build it. The exact tables are in [001_schema.sql](../db/migrations/001_schema.sql), changed by the later files in `db/migrations` (003 drops `access.active`).

An **item** below means a publication or a project. Both are rows in one table, and use the same form, the same page and the same rules.

## 1. Code layout

```
scholarfolio/
  docs/                 these documents
  institute/            institute.json and logo.svg: name, logo, colour, email domains. Changed once per college
  db/                   migrations and sample data
  src/app/              pages, see section 5
  src/server/           db, auth, queries, actions, crossref
  src/components/       lists, tabs, people box, form
  tests/                rules, database and click-through tests
```

## 2. Tables

| Table | Holds | Important rules in the database |
|---|---|---|
| `access` | Username and level (member or admin) | One row per username. Only members and admins (section 6) |
| `person` | One page per person | Username and page address are unique. A faculty member has a school, a department, or both. Links must be web addresses. Deleting a person deletes the items no one else from the institute is on; on shared items the name stays as text |
| `research` | One page per publication or project | Classification is Publication or Project. DOI is unique. Venue and DOI only on publications, end year and funder only on projects |
| `research_person` | The link, in order, with a role. The same for publications and projects | A person appears once per item. Everyone is a linked person or a name |
| `audit_log` | Who changed what | |

`person.links` and `person.other_info` are lists, shown in the order they are saved. `text` is Markdown:

```json
{
  "links": [
    { "label": "LinkedIn", "url": "https://www.linkedin.com/in/..." },
    { "label": "Bio page", "url": "https://college.edu/asha" }
  ],
  "other_info": [
    { "title": "Education", "text": "Ph.D., Sample University, 2010" },
    { "title": "Awards", "text": "Best Teacher Award, 2022" }
  ]
}
```

`research.details` holds the smaller fields. All are optional:

```json
{ "publisher": "Sample Press", "volume": "12", "issue": "3", "pages": "101-115", "issn": "1234-5678", "isbn": "", "patent_no": "", "grant_no": "" }
```

## 3. The forms

**A new faculty member.** An admin adds college email, name, designation, school and department on `/admin/people`, or many at once by CSV. The page exists at once, and the person can sign in and fill in the rest.

**School and department.** Two levels, one place per person. `department` holds a department or a centre. The school and department dropdowns are separate. The department dropdown lists entries under the selected school, with **No school** for independent departments and centres. **Add new** accepts a name that becomes selectable once the person is saved. The directory, research lists and admin people list let viewers filter by school, department, or both.

**A person's page.** Photo, qualification, public email, bio, interests, and two lists: links and other info. In each list, pick or type a name, fill it in, add as many as needed, and move them up or down. Name, type, designation, school, department and college email are set by an admin.

**A publication or project.** One form for both:

| Field | Publication | Project |
|---|---|---|
| Title, abstract, link | Yes | Yes |
| People, in order, each with an optional role | Yes | Yes |
| Type | Dropdown | Dropdown |
| Year | Published | Start |
| End year | No | Yes. Empty means still running, shown as "2023 - now" |
| Venue: journal, conference or book name | Yes | No |
| DOI, indexed in | Yes | No |
| Publisher, volume, issue, pages, ISSN, ISBN, patent number | Yes | No |
| Funded by, grant number | No | Yes |

**Dropdowns.** Type, role, school, department, person type and the names in the two lists are plain text on the row, not separate tables. The dropdown shows a starting list plus every value already in use, and a new one can be typed in. Typing "journal article" picks the existing "Journal Article".

| Dropdown | Starting list |
|---|---|
| Type of publication | Journal Article, Conference Paper, Conference Proceedings, Book Chapter, Book, Patent, Thesis, Report, Preprint, Magazine Article |
| Type of project | Sponsored, Consultancy, Internal |
| Role on a publication | Corresponding Author, Co-Author, Editor |
| Role on a project | Principal Investigator, Co-Investigator |
| Person type | Faculty, Scholar, Student |
| Link on a person's page | LinkedIn, Bio page, Google Scholar, ORCID, Scopus |
| Other info on a person's page | Education, Experience, Awards, Courses taught, Memberships |

## 4. Who can do what

| Action | Viewer | Member | Admin |
|---|---|---|---|
| View people, items, statistics | Yes | Yes | Yes |
| Edit a person's page: photo, qualification, public email, bio, interests, links, other info | No | Own | Yes |
| Change a person's name, type, designation, school, department, college email | No | No | Yes |
| Rename a school or department, or move a department to another school | No | No | Yes |
| Add an item | No | Yes | Yes |
| Edit or delete an item | No | If they are linked on it | Yes |
| Add a new faculty member | No | No | Yes |
| Add a scholar or student | No | While adding an item: email, name, type, school, department | Yes |
| Remove own link from an item ("Not mine") | No | Yes | Yes |
| Import, access, log | No | No | Yes |

## 5. Pages

| Address | Shows |
|---|---|
| `/` | Main page: all faculty as links, grouped by school, then by department or centre. Search box on top. Each heading has its own address, such as `/#computer-science`, and a person's page links back to it |
| `/people/[slug]` | The person's page: details, links, bio, other info and the two tabs. Changing tab does not load a new page; `#projects` at the end of the address opens the Projects tab |
| `/publications`, `/projects` | All of them, 50 per page. Filters: year, type, school, department |
| `/research/[slug]` | The page of one publication or project |
| `/add`, `/research/[slug]/edit` | The form. "Add" on the Projects tab opens it with Project chosen |
| `/stats` | Counts by year, type, school and department, with CSV download |
| `/search?q=` | People, publications and projects |
| `/login` | SSO, or the "view as" picker on the sample site |
| `/help` | Public guide for first-time users: what the site is, levels and permissions, how to add and correct research, tips, and where to send feedback or bug reports. Linked from the header and footer. Static text; update it when a rule in section 4 or 6 changes |
| `/account` | Signed in only: name, email, the levels with the person's own highlighted, and the admins to ask for more. The header's account menu links here |
| `/me` | Edit my page, with a link to view it. An admin edits anyone's page on `/admin/people/[id]` |
| `/admin/people` | Everyone, including scholars and students; add and edit. Also every school and department in use, to rename a school or rename or move a department |
| `/admin/import`, `/admin/access`, `/admin/log` | CSV import, permission levels, change history |

Public pages are rendered on each request, so a saved profile or research item is visible at once.

## 6. Save actions

| Action | Who | Checks | Result |
|---|---|---|---|
| `lookupDoi` | Member, admin | DOI is not already here | Filled form, nothing saved yet |
| `saveResearch` | Section 4 | Classification, title, type, year, and at least one person from the institute. DOI is free. End year is not before the start | The item and its people saved together; it shows on every linked page |
| `deleteResearch` | Section 4 | | The item and its links removed; logged |
| `notMine` | The linked person | Someone else from the institute stays on it. Otherwise the button is hidden and they edit it to link the right person, or delete it | Link removed, the name stays as text |
| `addPerson` | Section 4 | The email is a college email and is not already here. Only an admin can add faculty, with a school or a department | Person created. Added by an admin, they get member access; someone who already has access keeps their level. Added by a member, they get no access |
| `savePerson` | Section 4 | Every link is a web address | Saved and logged. A changed college email changes in `access` and `added_by` too. Ticking Former deletes their access row; unticking gives member access again |
| `deletePerson` | Admin | The confirm message counts the items first | The page is deleted, with every item no one else from the institute is on (outside co-authors don't count). On shared items the name stays as text. Member access is removed; an admin keeps theirs. Logged. Locks the items before the person, like `saveResearch`, so the two cannot deadlock |
| `movePlace` | Admin | | A school or department is renamed or moved for everyone in it, in one step; logged |
| `importCsv` | Admin | Section 9 | All rows saved, or none |
| `saveAccess` | Admin | Level is viewer, member or admin. The last admin cannot be lowered, even by themselves. "Add a person" takes member or admin and refuses an email already in the list, so it never changes someone by mistake | Saved and logged. `access` holds only members and admins. A viewer is anyone not on it, signed in or not; both can only read. Viewer deletes the row ("remove access"); their page, if any, stays |

## 7. Rules and queries

### 7.1 Adding a person to an item

One box per person, the same for publications and projects. What happens depends on what is typed:

| Typed | Result |
|---|---|
| `asha@college.edu`, a college email that exists | Linked |
| `asha`, the part before the @, if only one person has it | Linked |
| A name or part of it, such as `asha menon` | A list of matching people with department and email. Picking one links them |
| A name with nobody picked, such as `Lena Fischer` | Plain text, not clickable. If there were matches, the row says "not linked" and keeps them one click away, so a link is not missed by accident |
| A college email that is not in the list | A scholar or student can be added there: name, type, school and department, then linked. Added by a member, they get no access. A new faculty member is added by an admin; until then, type the name |
| An email from outside the college | Asks for the name instead |

The search behind the box. `$1` is what was typed. `$2` is each typed word as `%word%`, without dots, commas and titles such as Dr., so `asha menon` finds "Dr. Asha Vinodini Menon". The first row is linked by itself only when it is `exact` and no other row is.

```sql
select id, name, username, coalesce(department, school) as place,
       username = lower($1) or split_part(username, '@', 1) = lower($1) as exact
from person
where username = lower($1)
   or split_part(username, '@', 1) = lower($1)
   or name ilike all ($2)
order by exact desc, name
limit 10
```

If the name is printed differently, such as "A. V. Menon", it can be typed beside the link. Otherwise the person's own name is shown.

**Order and role.** People can be moved up or down, and each can have a role. The role is optional and moves with the person. On save, the whole list is replaced in one step.

**You first.** A new item starts with the signed-in person's own page linked, with "You are added by default". Only an admin or someone linked on it can edit it later, so a member who removes themselves, or has no page to link, sees a warning. Saving is not blocked. "Fill from DOI" keeps them: linked on the first author line that lists them, or else added at the end.

### 7.2 The two tabs on a person's page

There is no "add to page" step. The page simply lists every item that has a link to this person. One query fills both tabs, and `classification` decides which one. The counts on the tabs and on the type filter come from the same rows. The person's role is shown in both tabs if there is one.

```sql
select r.classification, r.slug, r.title, r.type, r.year, r.end_year, r.venue, r.funded_by, a.role
from research_person a
join research r on r.id = a.research_id
where a.person_id = $1
order by r.year desc, r.title
```

### 7.3 People on an item

`slug` is empty for people from outside, so they are plain text.

```sql
select a.position, coalesce(a.name, x.name) as name, x.slug, a.role
from research_person a
left join person x on x.id = a.person_id
where a.research_id = $1
order by a.position
```

### 7.4 "Works with"

Publications and projects are counted together.

```sql
select x.slug, x.name, count(*) as together
from research_person me
join research_person o on o.research_id = me.research_id and o.person_id <> me.person_id
join person x on x.id = o.person_id
where me.person_id = $1
group by x.id
order by together desc, x.name
```

### 7.5 Main page

Titles such as Dr. and Prof. are ignored when sorting, so each group is alphabetical by name. People with a school but no department come first under that school. Departments without a school come last, with no school heading above them.

```sql
select x.school, x.department, x.slug, x.name, x.designation,
       count(*) filter (where r.classification = 'Publication') as publications,
       count(*) filter (where r.classification = 'Project') as projects
from person x
left join research_person a on a.person_id = x.id
left join research r on r.id = a.research_id
where x.type = 'Faculty' and not x.former
group by x.id
order by x.school nulls last, x.department nulls first, regexp_replace(lower(x.name), '^((dr|prof|mrs|mr|ms)[. ]+)+', '')
```

Scholars and students are not on the main page, but their pages open from search and from items.

### 7.6 DOI

Only for publications. Stored in one form: lower case, no `https://doi.org/`, no `doi:`. The lookup asks Crossref and fills title, type, authors, venue, year, publisher, volume, issue and pages.

- The author names come filled in, in order. Each box already lists the people who match, and the member picks the right one. Editors come in with the role Editor.
- Often there is no abstract, so that box is always shown. In a trial, only 1 of 4 real publications had one.
- If Crossref does not answer in 8 seconds, the member fills the form by hand.

| Crossref type | Our type |
|---|---|
| `journal-article` | Journal Article |
| `proceedings-article` | Conference Paper |
| `proceedings` | Conference Proceedings |
| `book-chapter`, `book-section`, `book-part` | Book Chapter |
| `book`, `monograph`, `edited-book`, `reference-book` | Book |
| `dissertation` | Thesis |
| `report` | Report |
| `posted-content` | Preprint |
| anything else | Left empty; the member picks one |

### 7.7 The same one twice

- **Same DOI:** refused; it shows the address of the existing one. Someone on it can add a missing author.
- **Same title in the same classification:** a warning with a link. Capitals, spaces and punctuation are ignored. It can still be saved, because a conference and a journal version may share a title.
- A project and a publication with the same title give no warning.

If a duplicate still gets in, delete one of them.

### 7.8 Counting

An item counts **once** for the institute, **once for each school** and **once for each department or centre** that has a linked person. Items without a linked person count only for the institute. A project counts in the year it starts. One query gives all three levels:

```sql
select case grouping(x.school, x.department) when 3 then 'Institute' when 1 then 'School' else 'Department' end as level,
       x.school, x.department, r.classification, r.year, r.type, count(distinct r.id) as total
from research r
left join research_person a on a.research_id = r.id
left join person x on x.id = a.person_id
group by rollup (x.school, x.department), r.classification, r.year, r.type
having grouping(x.school, x.department) = 3
    or (grouping(x.school, x.department) = 1 and x.school is not null)
    or (grouping(x.school, x.department) = 0 and x.department is not null)
order by grouping(x.school, x.department) desc, 2 nulls last, 3 nulls first, 4, 5 desc, 6
```

So department totals can add up to more than their school's total, and school totals to more than the institute's. The page says this. A college without schools does not see the school level.

### 7.9 Citations

Only for publications. Made from the fields, so they always match the page: IEEE, APA and BibTeX, with a copy button. People with the role Editor are given as editors, everyone else as authors. A type that was typed in by someone uses the general form (`@misc` in BibTeX).

### 7.10 Page addresses

Made once from the title, or from the person's name without Dr. or Prof.: small letters, digits and dashes. If the address is taken, `-2` is added. It never changes later, so shared links keep working. A title with no English letters, such as one in Malayalam or Hindi, gets `publication-2024`.

### 7.11 Login and permission check

1. SSO returns an email and a permanent ID. Only the college's own SSO is accepted. An email from `emailDomains`, or one in `access`, signs in; any other gets "Sign in with your college account." With no `emailDomains` set, any email signs in.
2. For someone in `access`, the first sign-in saves the ID in `access.sso_id`. Later sign-ins must match it.
3. The level is read from `access` on every request. Not in it: viewer. A viewer is anyone not on the access list, signed in or not; both can only read. A signed-in viewer sees a notice linking to `/account`. The person's own page is the `person` row with the same username.

## 8. Edge cases

| Case | What happens |
|---|---|
| Two people with the same name | The list shows their department and email, so the right one is picked |
| Same word before the @ in two domains, such as staff and student mail | Not linked by itself; the list is shown |
| Someone is linked by mistake | They click "Not mine", or anyone else on it corrects it |
| Nobody from the institute is left on an item | Cannot happen: a save needs one, "Not mine" is refused for the last one, and deleting a person's page deletes the items only they were on. Older data, such as one item in the sample, may have such items; they stay in the full list and search until an admin corrects or deletes them |
| Saved as Publication but it is a Project | Change the classification in the form. Fields that do not apply are cleared after a warning, and it moves to the other tab on everyone's page. People and their order stay; their roles can be changed there |
| An author joins the institute later | Add the person, then link them on the older items |
| Someone leaves | Marked "Former member (access is removed)", so they are a viewer. Page, items and links stay |
| Someone returns | Untick Former; they get member access again. An admin can raise it |
| A page is deleted | Items only they were on (from the institute) are deleted with it. Shared items stay, with their name as plain text. Mark them former instead to keep everything |
| Someone's college email changes | An admin changes it once. Login, links and page stay |
| Someone works in a department and also in a centre | They belong to one of them. The other goes in the designation, such as "Director, Centre for AI" |
| A department is renamed, or moves to another school | An admin changes it once, and everyone in it changes |
| Two schools have a department with the same name | They stay separate: the dropdown, the main page and the counts always use both levels |
| A student is a co-author | Added as a person of type Student. Their page works the same way |
| A link is typed without `https://`, such as `linkedin.com/in/...` | `https://` is added. Anything that is not a web address is refused |
| A long bio or other info | The first lines are shown, with "more", so the tabs stay near the top |
| A very long word, such as a title or name with no spaces | It wraps, so no page scrolls sideways, even on a phone |
| Someone has filled in nothing yet | The page shows only their name, designation, department and the two tabs |
| An item with 100+ people | First 10 are shown, with "show all" |
| Two people add the same DOI at the same moment | The unique DOI stops the second one |
| Two people edit one item, or one person's page, at once | The second one is told it has changed and is asked to reload |
| A save is refused, or the connection drops | The form says why and keeps everything that was typed |
| Someone is unlinked from an item in the form | Their name stays as plain text |
| A signed-out person or a viewer asks for part of an admin page | Every admin page checks the person itself, not only the shared layout |

## 9. CSV

Preview shows new rows, changed rows, warnings and errors. Nothing is saved until there are no errors.

| File | Columns |
|---|---|
| People | `username, name, type, designation, school, department, public_email, qualification, interests, links` |
| Publications and projects | `classification, type, title, year, end_year, people, venue, funded_by, doi, abstract, url, indexed_in, publisher, volume, issue, pages, issn, isbn, patent_no, grant_no` |
| Report (download) | `classification, type, title, people, schools, departments, year, end_year, venue, funded_by, doi, issn, indexed_in` |

Several values in one cell are separated by `;`. `links` is written as `LinkedIn: https://www.linkedin.com/in/...; Google Scholar: https://...`. Photo, bio and other info are not in the file; each person fills them in on their page.

`people` works like the form, in order: `asha@college.edu; ravi@college.edu; Lena Fischer`. A role can follow a colon: `asha@college.edu: Corresponding Author; ravi@college.edu`.

| In `people` | Preview says |
|---|---|
| Email in the people list | Linked |
| Any other email | Error, so no link is lost silently |
| Plain name | Plain text. A warning if it matches someone in the people list |

A row is a change, not a new one, when it matches what is already here: people by username, items by DOI, or else by classification, title and year. A person without an email is found by the exact name, school and department, and keeps their links on items by name. A faculty row without a school and a department is an error. A department that is already under another school is a warning, in case it was mistyped.

**A column left out keeps what is saved.** A sheet with only `username, name, qualification` changes nothing else. An empty cell clears the field, except for what people fill in themselves (public email, qualification, interests, links), which is kept.

Blank lines are skipped but counted, so a line number in a message is the row in the spreadsheet. Files saved as plain "CSV" by Excel work as well as "CSV UTF-8". Lengths are checked as in the forms, so an imported person can still save their page.

In downloads, a cell starting with `=`, `+`, `-` or `@` gets a leading quote, so Excel cannot run it as a formula.

## 10. Settings

`DATABASE_URL`, `AUTH_SECRET`, `APP_URL`, `SSO_ISSUER`, `SSO_CLIENT_ID`, `SSO_CLIENT_SECRET`, `CROSSREF_CONTACT_EMAIL`. All stay on the server, in `.env.local` or the host's settings.

The database must use UTF-8, which is the normal setting, so titles in any language work.

**Institute details are files, not a table.** The `institute/` folder holds `institute.json` (name, short name, colour, `emailDomains`, `sample`) and `logo.svg`. Change them once when deploying to a college. The phone app icon is made from the logo.

**Photos** are made small (400 px JPEG) in the browser and stored in `person.photo`, so no file storage service is needed.

The "view as" picker works only when `sample` is true **and** no SSO is set, so a real site can never show it.

## 11. Already tested

The tables and the queries above were run on Postgres 19 with made-up data, in three rounds. All 104 checks passed:

- **School and department:** the main page as drawn in the HLD, a centre instead of a department, a school without departments, a college without schools, two departments with the same name, renaming and moving, and counts on all three levels.
- **Faculty page:** the whole page as drawn in the HLD, with links, other info, both tabs and "Works with". A new faculty member added by an admin is on the main page at once.
- **One form, two tabs:** a publication and a project added the same way, each showing on both people's pages in the right tab.
- **Order and roles:** the same on both. Moving someone up, "Not mine" and a changed classification all keep the roles right.
- **Types:** Journal Article, Conference Paper, Conference Proceedings, Book Chapter, and one newly typed in.
- **People box:** email in capitals, username only, names typed in different ways, two people with the same name, unknown and outside emails.
- **Corrections:** a wrong classification changed later, an author who joins later, a changed college email, someone who left.
- **Other:** the same DOI or title again, titles in Malayalam and Hindi, sorting, counts, people and links in a CSV.
- **Bad data:** 22 kinds refused, such as a faculty member with neither school nor department, a script as a link, a DOI on a project, a person twice on one item, and a person linked to an item while their page is being deleted.

Speed, database time only, with 40,000 publications, 10,000 projects and 2,700 people: a person's page took about 1 ms, the main page under 0.1 seconds and the statistics page about 0.3 seconds.
