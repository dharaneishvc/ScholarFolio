// Read-only queries for the public pages (LLD 7).
import { row, rows } from "./db";
import { contains, nameWords, normDoi, placeIds, placeKey, type Place, type PlaceFilter } from "@/lib/rules";

const PAGE = 50;

/** Strips Dr. and Prof. for sorting, the same as stripTitles. */
const SORT_NAME = "regexp_replace(lower(x.name), '^((dr|prof|mrs|mr|ms)[. ]+)+', '')";

type FacultyRow = Place & { slug: string; name: string; designation: string | null; publications: number; projects: number };

/** All faculty grouped by school, then department or centre (LLD 7.5). */
export async function mainPage(filter: PlaceFilter) {
  const [list, places, totals] = await Promise.all([
    rows<FacultyRow>(`
      select x.school, x.department, x.slug, x.name, x.designation,
             count(*) filter (where r.classification = 'Publication') as publications,
             count(*) filter (where r.classification = 'Project') as projects
      from person x
      left join research_person a on a.person_id = x.id
      left join research r on r.id = a.research_id
      where x.type = 'Faculty' and not x.former
        and (not $1::boolean or x.school is not distinct from $2::text)
        and ($3::text is null or x.department = $3)
      group by x.id
      order by x.school nulls last, x.department nulls first, ${SORT_NAME}`,
      [filter.school !== undefined, filter.school ?? null, filter.department ?? null]),
    allPlaces(),
    row<{ publications: number; projects: number }>(`
      select count(*) filter (where classification = 'Publication') as publications,
             count(*) filter (where classification = 'Project') as projects
      from research`),
  ]);
  const ids = placeIds(places);
  type Group = { id: string; department: string | null; people: FacultyRow[] };
  const schools: { school: string | null; id: string | null; groups: Group[] }[] = [];
  for (const p of list) {
    let s = schools[schools.length - 1];
    if (!s || s.school !== p.school) schools.push(s = { school: p.school, id: p.school ? ids.get(placeKey({ school: p.school, department: null })) ?? null : null, groups: [] });
    let g = s.groups[s.groups.length - 1];
    if (!g || g.department !== p.department) s.groups.push(g = { id: ids.get(placeKey(p))!, department: p.department, people: [] });
    g.people.push(p);
  }
  return { schools, places, totals: { ...totals!, people: list.length } };
}

export async function allPlaces() {
  const list = await rows<Place>("select distinct school, department from person where school is not null or department is not null");
  // School headings exist even when every person there has a department.
  const schools = [...new Set(list.map((p) => p.school).filter((s): s is string => !!s))];
  return [...list, ...schools.filter((s) => !list.some((p) => p.school === s && !p.department)).map((school) => ({ school, department: null }))];
}

export type TabItem = {
  classification: "Publication" | "Project"; slug: string; title: string; type: string; year: number; end_year: number | null;
  venue: string | null; funded_by: string | null; role: string | null;
};
type ListItem = TabItem & { people: { name: string; slug: string | null }[]; people_count: number };

/** Both tabs from one query; classification decides the tab (LLD 7.2). */
export async function personTabs(personId: number) {
  return rows<TabItem>(`
    select r.classification, r.slug, r.title, r.type, r.year, r.end_year, r.venue, r.funded_by, a.role
    from research_person a
    join research r on r.id = a.research_id
    where a.person_id = $1
    order by r.year desc, r.title`, [personId]);
}

/** Publications and projects counted together (LLD 7.4). */
export async function worksWith(personId: number) {
  return rows<{ slug: string; name: string; together: number }>(`
    select x.slug, x.name, count(distinct me.research_id) as together
    from research_person me
    join research_person o on o.research_id = me.research_id and o.person_id <> me.person_id
    join person x on x.id = o.person_id
    where me.person_id = $1
    group by x.id
    order by together desc, x.name
    limit 12`, [personId]);
}

export async function listResearch(classification: "Publication" | "Project", f: PlaceFilter & { year: number | null; type: string; page: number }) {
  const params = [classification, f.year, f.type || null, f.school !== undefined, f.school ?? null, f.department ?? null];
  const where = `r.classification = $1 and ($2::int is null or r.year = $2) and ($3::text is null or r.type = $3)
    and ((not $4::boolean and $6::text is null) or exists (
      select 1 from research_person a join person x on x.id = a.person_id
      where a.research_id = r.id and (not $4 or x.school is not distinct from $5::text) and ($6 is null or x.department = $6)))`;
  const [list, total, years, types] = await Promise.all([
    rows<ListItem>(`
      select r.classification, r.slug, r.title, r.type, r.year, r.end_year, r.venue, r.funded_by, null as role,
        (select coalesce(json_agg(json_build_object('name', coalesce(b.name, y.name), 'slug', y.slug) order by b.position), '[]')
           from (select * from research_person where research_id = r.id order by position limit 8) b
           left join person y on y.id = b.person_id) as people,
        (select count(*) from research_person where research_id = r.id) as people_count
      from (select * from research r where ${where} order by r.year desc, r.title, r.id limit ${PAGE} offset ${(f.page - 1) * PAGE}) r
      order by r.year desc, r.title, r.id`, params),
    row<{ n: number }>(`select count(*) as n from research r where ${where}`, params),
    rows<{ year: number }>("select distinct year from research where classification = $1 order by year desc", [classification]),
    rows<{ type: string }>("select type from research where classification = $1 group by type order by count(*) desc, type", [classification]),
  ]);
  return { list, total: total!.n, more: total!.n > f.page * PAGE, years: years.map((y) => y.year), types: types.map((x) => x.type) };
}

type StatRow = { level: "Institute" | "School" | "Department"; school: string | null; department: string | null; classification: string; year: number; type: string; total: number };

/** All three levels in one query (LLD 7.8). An item counts once per level it reaches. */
export async function stats(from: number | null, to: number | null) {
  return rows<StatRow>(`
    select case grouping(x.school, x.department) when 3 then 'Institute' when 1 then 'School' else 'Department' end as level,
           x.school, x.department, r.classification, r.year, r.type, count(distinct r.id) as total
    from research r
    left join research_person a on a.research_id = r.id
    left join person x on x.id = a.person_id
    where ($1::int is null or r.year >= $1) and ($2::int is null or r.year <= $2)
    group by rollup (x.school, x.department), r.classification, r.year, r.type
    having grouping(x.school, x.department) = 3
        or (grouping(x.school, x.department) = 1 and x.school is not null)
        or (grouping(x.school, x.department) = 0 and x.department is not null)
    order by grouping(x.school, x.department) desc, 2 nulls last, 3 nulls first, 4, 5 desc, 6`, [from, to]);
}

/** Items no one from the institute is linked to any more still count in the institute total. */
export async function unlinkedCount(from: number | null, to: number | null) {
  return (await row<{ n: number }>(`
    select count(*) as n from research r
    where ($1::int is null or r.year >= $1) and ($2::int is null or r.year <= $2)
      and not exists (select 1 from research_person a where a.research_id = r.id and a.person_id is not null)`, [from, to]))!.n;
}

type PersonHit = { slug: string; name: string; type: string; designation: string | null; place: string | null; former: boolean };

export async function search(q: string) {
  const typed = q.trim().slice(0, 200);
  if (!typed) return { people: [], research: [] };
  const words = nameWords(typed);
  const doi = normDoi(typed);
  const [people, research] = await Promise.all([
    rows<PersonHit>(`
      select x.slug, x.name, x.type, x.designation, coalesce(x.department, x.school) as place, x.former
      from person x
      where (cardinality($2::text[]) > 0 and x.name ilike all ($2::text[]))
         or x.username = lower($1) or split_part(x.username, '@', 1) = lower($1)
         or exists (select 1 from unnest(x.interests) i where i ilike $3)
      order by x.former, ${SORT_NAME} limit 30`, [typed, words, contains(typed)]),
    rows<TabItem>(`
      select r.classification, r.slug, r.title, r.type, r.year, r.end_year, r.venue, r.funded_by, null as role
      from research r
      where ($3::text is not null and r.doi = $3)
         or (cardinality($2::text[]) > 0 and r.title ilike all ($2::text[]))
         or r.title % $1
         or exists (select 1 from research_person a where a.research_id = r.id and a.person_id is null and cardinality($2::text[]) > 0 and a.name ilike all ($2::text[]))
      order by (r.doi = $3) is true desc, similarity(r.title, $1) desc, r.year desc limit 50`, [typed, words, doi]),
  ]);
  return { people, research };
}
