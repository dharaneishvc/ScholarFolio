import type pg from "pg";
import { row, rows, tx, type Db } from "./db";
import { audit, fail } from "./errors";
import { freeSlug } from "./people";
import { CLASSIFICATIONS, INDEXES, PROJECT_ROLES, PROJECT_TYPES, PUBLICATION_ROLES, PUBLICATION_TYPES } from "@/lib/lists";
import { isEmail, mergeList, normDoi, pickExisting, researchSlug, splitList, webUrl } from "@/lib/rules";
import { DETAIL_KEYS, isEditor, PROJECT_DETAILS, type Details, type PersonRef, type ResearchInput, type User } from "@/lib/types";

export type ResearchRow = {
  id: number; classification: "Publication" | "Project"; type: string; slug: string; title: string; title_key: string;
  year: number; end_year: number | null; abstract: string | null; url: string | null; details: Details;
  venue: string | null; doi: string | null; indexed_in: string[]; funded_by: string | null;
  added_by: string; added_at: Date; updated_at: Date; version: string;
};

const COLS = `r.id, r.classification, r.type, r.slug, r.title, r.title_key, r.year, r.end_year, r.abstract, r.url, r.details,
  r.venue, r.doi, r.indexed_in, r.funded_by, r.added_by, r.added_at, r.updated_at, r.updated_at::text as version`;

/** name is what the item shows; own is the person's name on their page; printed is set when the item prints it differently. */
export type ItemPerson = { position: number; person_id: number | null; name: string; own: string | null; printed: string | null; slug: string | null; username: string | null; role: string | null; place: string | null; former: boolean };

export async function getResearch(slug: string, db?: Db) {
  const r = await row<ResearchRow>(`select ${COLS} from research r where r.slug = $1`, [slug], db);
  if (!r) return null;
  const people = await rows<ItemPerson>(`
    select a.position, a.person_id, coalesce(a.name, x.name) as name, x.name as own, a.name as printed, x.slug, x.username, a.role,
           coalesce(x.department, x.school) as place, coalesce(x.former, false) as former
    from research_person a left join person x on x.id = a.person_id
    where a.research_id = $1 order by a.position`, [r.id], db);
  return { ...r, people };
}

export async function duplicateResearch(id: number) {
  return rows<{ slug: string; title: string; year: number }>(`
    select other.slug, other.title, other.year
    from research current
    join research other on other.classification = current.classification
      and other.title_key = current.title_key and other.id <> current.id
    where current.id = $1
    order by other.year desc
    limit 5`, [id]);
}

/** Admin, or anyone linked on it (LLD 4). */
export async function canEditResearch(user: User | null, r: { id: number }, db?: Db) {
  if (!isEditor(user)) return false;
  if (user.level === "admin") return true;
  return !!(await row("select 1 from research_person a join person x on x.id = a.person_id where a.research_id = $1 and x.username = $2", [r.id, user.username], db));
}

/** For the dropdowns on the form: the starting lists, and every value already in use. */
export async function researchOptions(db?: Db) {
  const used = await rows<{ list: string; v: string }>(`
    select 'types ' || classification as list, type as v from research
    union select 'roles ' || r.classification, a.role from research_person a join research r on r.id = a.research_id where a.role is not null
    union select 'indexes', unnest(indexed_in) from research`, [], db);
  const of = (list: string) => used.filter((u) => u.list === list).map((u) => u.v);
  return {
    Publication: { types: mergeList(PUBLICATION_TYPES, of("types Publication")), roles: mergeList(PUBLICATION_ROLES, of("roles Publication")) },
    Project: { types: mergeList(PROJECT_TYPES, of("types Project")), roles: mergeList(PROJECT_ROLES, of("roles Project")) },
    indexes: mergeList(INDEXES, of("indexes")),
  };
}

/** The value already in use, whatever its capitals. A new one is added, so the next row of an import finds it. */
function pick(value: string | null, list: string[]) {
  const found = pickExisting(value, list);
  if (found && !list.includes(found)) list.push(found);
  return found;
}

const s = (v: unknown, max: number, what: string) => {
  const x = typeof v === "string" ? v.trim().replace(/\r\n/g, "\n") : typeof v === "number" ? String(v) : "";
  if (x.length > max) fail(`${what} is too long (at most ${max} characters).`);
  return x || null;
};

const year = (v: unknown, what: string) => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1900 || n > 2100) fail(`${what} must be a year between 1900 and 2100.`);
  return n;
};

/** Checks and cleans the form, without saving. Fields that do not apply to the classification are cleared (LLD 8). */
export async function cleanResearch(input: ResearchInput, c: Db, options: Awaited<ReturnType<typeof researchOptions>>) {
  const classification = CLASSIFICATIONS.find((k) => k === input.classification) ?? fail("Choose publication or project.");
  const project = classification === "Project";
  const title = s(input.title, 1000, "The title") ?? fail("Enter the title.");
  const { types, roles } = options[classification];
  const type = pick(s(input.type, 100, "The type"), types) ?? fail("Choose the type.");
  const start = year(input.year, project ? "The start year" : "The year") ?? fail(project ? "Enter the start year." : "Enter the year.");
  const endYear = project ? year(input.end_year, "The end year") : null;
  if (endYear !== null && endYear < start) fail("The end year cannot be before the start year.");
  const rawUrl = s(input.url, 1000, "The link");
  const url = rawUrl ? webUrl(rawUrl) ?? fail(`"${rawUrl}" is not a web address.`) : null;

  let doi: string | null = null;
  const rawDoi = project ? null : s(input.doi, 300, "The DOI");
  if (rawDoi) doi = normDoi(rawDoi) ?? fail(`"${rawDoi}" is not a DOI. A DOI starts with 10., such as 10.1109/abc.2024.123`);
  const indexed = project ? [] : [...new Set((Array.isArray(input.indexed_in) ? input.indexed_in : splitList(input.indexed_in))
    .map((x) => pick(x, options.indexes)).filter((x): x is string => !!x))];
  if (indexed.length > 20 || indexed.some((x) => x.length > 60)) fail("Too many indexes, or one is too long.");

  const details: Details = {};
  for (const k of DETAIL_KEYS) {
    if (PROJECT_DETAILS.includes(k) !== project) continue;
    const v = s(input.details?.[k], 200, `The ${k.replace("_", " ")}`);
    if (v) details[k] = v;
  }

  const people: PersonRef[] = [];
  const seen = new Set<number>();
  for (const p of input.people ?? []) {
    const personId = p.person_id ? Number(p.person_id) : null;
    const name = s(p.name, 300, "A name");
    if (!personId && !name) continue;
    if (!personId && name && isEmail(name)) fail(`"${name}" is an email. Pick the person, or type their name instead.`);
    if (personId !== null) {
      if (!Number.isInteger(personId) || personId < 1 || personId > 2_147_483_647) fail("Pick each person again.");
      if (seen.has(personId)) fail("The same person is listed twice. Remove one of them.");
      seen.add(personId);
    }
    people.push({ person_id: personId, name, role: pick(s(p.role, 100, "A role"), roles) });
  }
  if (people.length > 3000) fail("At most 3000 people on one item.");
  const found = await rows<{ id: number; name: string }>("select id, name from person where id = any($1::int[])", [[...seen]], c);
  if (found.length !== seen.size) fail("Someone in the list was deleted. Pick them again.");
  // A printed name the same as the person's own is not kept, so a later change of name shows everywhere.
  const own = new Map(found.map((f) => [f.id, f.name]));
  for (const p of people) if (p.person_id && p.name === own.get(p.person_id)) p.name = null;

  return {
    classification, type, title, year: start, end_year: endYear, url, doi, indexed_in: indexed, details, people,
    abstract: s(input.abstract, 20000, "The abstract"),
    venue: project ? null : s(input.venue, 500, "The venue"),
    funded_by: project ? s(input.funded_by, 300, "Funded by") : null,
  };
}

type Saved = { id: number; slug: string; warnings: string[] };

/** Refuses a DOI that another item already has (LLD 7.7). */
export async function checkDoi(doi: string, id: number | null, db?: Db) {
  const other = await row<{ slug: string }>("select slug from research where doi = $1 and id is distinct from $2", [doi, id], db);
  if (other) fail(`This DOI is already here: /research/${other.slug}. Ask someone on it to add a missing author.`);
}

/** The item and its people in one step, so it shows on every linked page at once (LLD 6). An import passes what it already cleaned. */
export async function saveResearch(user: User, input: ResearchInput, client?: pg.PoolClient, cleaned?: Awaited<ReturnType<typeof cleanResearch>>): Promise<Saved> {
  const go = async (c: pg.PoolClient): Promise<Saved> => {
    const v = cleaned ?? await cleanResearch(input, c, await researchOptions(c));
    if (!v.people.some((p) => p.person_id)) fail("Add at least one person from the institute. Type their name or college email and pick them.");
    const id = input.id ? Number(input.id) : null;
    let before: Awaited<ReturnType<typeof getResearch>> = null;
    if (id) {
      const cur = await row<{ slug: string }>("select slug from research where id = $1 for update", [id], c);
      if (!cur) fail("This item was deleted by someone else.");
      before = await getResearch(cur.slug, c);
      if (!(await canEditResearch(user, before!, c))) fail("Only an admin or someone linked on it can change it.");
      if (input.version && input.version !== before!.version) fail("Someone else changed this while you were editing. Copy your changes, reload the page and try again.");
    }
    if (v.doi) await checkDoi(v.doi, id, c);
    const values = [v.classification, v.type, v.title, v.year, v.end_year, v.abstract, v.url, JSON.stringify(v.details), v.venue, v.doi, v.indexed_in, v.funded_by];
    let saved: { id: number; slug: string };
    if (id) {
      saved = (await row<{ id: number; slug: string }>(`
        update research set classification = $2, type = $3, title = $4, year = $5, end_year = $6, abstract = $7, url = $8, details = $9,
          venue = $10, doi = $11, indexed_in = $12, funded_by = $13, updated_at = now()
        where id = $1 returning id, slug`, [id, ...values], c))!;
      await c.query("delete from research_person where research_id = $1", [id]);
    } else {
      saved = (await row<{ id: number; slug: string }>(`
        insert into research (classification, type, title, year, end_year, abstract, url, details, venue, doi, indexed_in, funded_by, slug, added_by)
        values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) returning id, slug`,
        [...values, await freeSlug(c, "research", researchSlug(v.title, v.classification, v.year)), user.username], c))!;
    }
    await c.query(`
      insert into research_person (research_id, position, person_id, name, role)
      select $1, e.ord, (e.v ->> 'person_id')::int, e.v ->> 'name', e.v ->> 'role'
      from jsonb_array_elements($2::jsonb) with ordinality as e(v, ord)`,
      [saved.id, JSON.stringify(v.people)]);
    const after = await getResearch(saved.slug, c);
    await audit(c, user, id ? "edit" : "add", "research", saved.id, before && strip(before), strip(after!));

    const warnings: string[] = [];
    const same = await rows<{ slug: string; title: string; year: number }>(
      "select slug, title, year from research where title_key = $1 and classification = $2 and id <> $3 limit 3", [after!.title_key, v.classification, saved.id], c);
    for (const x of same) warnings.push(`A ${v.classification.toLowerCase()} with the same title is already here (${x.year}): /research/${x.slug}. If it is the same one, delete one of them.`);
    if (before && before.classification !== v.classification) warnings.push(`Moved to ${v.classification === "Project" ? "Projects" : "Publications"} on everyone's page.`);
    return { id: saved.id, slug: saved.slug, warnings };
  };
  return client ? go(client) : tx(go);
}

const strip = (r: NonNullable<Awaited<ReturnType<typeof getResearch>>>) => ({
  ...r, title_key: undefined, version: undefined,
  people: r.people.map((p) => ({ person_id: p.person_id, name: p.printed ?? (p.person_id ? undefined : p.name), role: p.role ?? undefined })),
});

export async function deleteResearch(user: User, id: number) {
  return tx(async (c) => {
    const cur = await row<{ slug: string }>("select slug from research where id = $1 for update", [id], c);
    if (!cur) fail("It was already deleted.");
    const before = (await getResearch(cur.slug, c))!;
    if (!(await canEditResearch(user, before, c))) fail("Only an admin or someone linked on it can delete it.");
    await c.query("delete from research where id = $1", [id]);
    await audit(c, user, "delete", "research", id, strip(before), null);
    return before;
  });
}

/** "Not mine": the link to me is removed, the name stays as plain text (LLD 6). */
export async function notMine(user: User, id: number) {
  return tx(async (c) => {
    const me = await row<{ id: number; name: string }>("select id, name from person where username = $1", [user.username], c);
    if (!me) fail("You have no page here, so you are not linked to anything.");
    const r = await row<{ slug: string }>("select slug from research where id = $1 for update", [id], c);
    if (!r) fail("It was deleted.");
    const before = await row<{ position: number; person_id: number; name: string | null; role: string | null }>(
      "select position, person_id, name, role from research_person where research_id = $1 and person_id = $2", [id, me.id], c);
    if (!before) fail("You are not linked to this one.");
    const others = await row("select 1 from research_person where research_id = $1 and person_id <> $2 limit 1", [id, me.id], c);
    if (!others) fail("You are the only person from the institute on this. Edit it to link the right person, or delete it.");
    const after = { ...before, name: before.name ?? me.name, person_id: null };
    await c.query("update research_person set name = $3, person_id = null where research_id = $1 and person_id = $2", [id, me.id, after.name]);
    await c.query("update research set updated_at = now() where id = $1", [id]);
    await audit(c, user, "not mine", "research", id, before, after);
    return r.slug;
  });
}
