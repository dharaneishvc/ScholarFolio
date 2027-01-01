import type pg from "pg";
import { lastAdminCheck } from "./admin";
import { pool, row, rows, tx, type Db } from "./db";
import { audit, fail } from "./errors";
import { institute } from "./institute";
import { INFO_TITLES, LINK_LABELS, PERSON_TYPES } from "@/lib/lists";
import { isCollegeEmail, isEmail, matchPlace, mergeList, nameWords, personSlug, pickExisting, splitList, webUrl, type Place } from "@/lib/rules";
import { isEditor, type Info, type Link, type Match, type User } from "@/lib/types";

/** Trimmed text of a sensible length, or null when it is empty. */
export const t = (v: unknown, max: number, what: string) => {
  const s = typeof v === "string" ? v.trim().replace(/\r\n/g, "\n") : "";
  if (s.length > max) fail(`${what} is too long (at most ${max} characters).`);
  return s || null;
};

export type PersonRow = {
  id: number; username: string | null; slug: string; name: string; type: string; designation: string | null;
  school: string | null; department: string | null; qualification: string | null; public_email: string | null;
  bio: string | null; interests: string[]; links: Link[]; other_info: Info[]; former: boolean; photo_v: string | null; version: string;
};

const PERSON_COLS = `id, username, slug, name, type, designation, school, department, qualification, public_email, bio,
  interests, links, other_info, former, left(md5(photo), 8) as photo_v, xmin::text as version`; // xmin changes on every update

export async function getPerson(by: { id?: number; slug?: string; username?: string }, db?: Db) {
  const [col, val] = by.id !== undefined ? ["id", by.id] : by.slug !== undefined ? ["slug", by.slug] : ["username", by.username?.toLowerCase()];
  return row<PersonRow>(`select ${PERSON_COLS} from person where ${col} = $1`, [val], db);
}

/** The signed-in person's own page, as the research form lists it, if they have one. */
export async function myMatch(user: User) {
  return row<Match>("select id, name, username, slug, coalesce(department, school) as place, former from person where username = $1", [user.username]);
}

export async function personPhoto(slug: string) {
  return row<{ photo: Buffer; v: string }>("select photo, left(md5(photo), 8) as v from person where slug = $1 and photo is not null", [slug]);
}

/** Who can change what on a person's page (LLD 4). */
export function canEditPerson(user: User | null, p: { username: string | null }) {
  if (!isEditor(user)) return false;
  return user.level === "admin" || (!!p.username && p.username === user.username);
}

/** The first free page address: "x", then "x-2", "x-3"... Only exact addresses are looked up, so it stays fast with many pages. */
export async function freeSlug(c: Db, table: "person" | "research", base: string) {
  for (let from = 1; ; from += 100) {
    const tries = Array.from({ length: 100 }, (_, i) => (from + i === 1 ? base : `${base}-${from + i}`));
    const taken = new Set((await rows<{ slug: string }>(`select slug from ${table} where slug = any($1)`, [tries], c)).map((r) => r.slug));
    const free = tries.find((slug) => !taken.has(slug));
    if (free) return free;
  }
}

export async function usedTypes(c?: Db) {
  return mergeList(PERSON_TYPES, (await rows<{ type: string }>("select distinct type from person", [], c)).map((r) => r.type));
}

/** For the dropdowns on a person's page: the starting lists, and every name already in use. */
export async function personOptions(c?: Db) {
  const used = await rows<{ list: string; v: string }>(`
    select 'types' as list, type as v from person
    union select 'links', l ->> 'label' from person, jsonb_array_elements(links) l
    union select 'info', o ->> 'title' from person, jsonb_array_elements(other_info) o`, [], c);
  const of = (list: string) => used.filter((u) => u.list === list).map((u) => u.v);
  return { types: mergeList(PERSON_TYPES, of("types")), links: mergeList(LINK_LABELS, of("links")), info: mergeList(INFO_TITLES, of("info")) };
}

export async function normPlace(c: Db, school: string | null, department: string | null) {
  return matchPlace(await rows<Place>("select distinct school, department from person", [], c), school, department);
}

/** Only an admin's change gives member access; someone who already has access keeps their level. */
async function giveMember(c: Db, user: User, username: string) {
  if (user.level !== "admin") return;
  await c.query("insert into access (username, level) values ($1, 'member') on conflict (username) do nothing", [username]);
}

export type NewPerson = { username?: string | null; name: string; type?: string | null; designation?: string | null; school?: string | null; department?: string | null };

/**
 * An admin adds anyone. A member adds only a scholar or student, while adding an item (LLD 4).
 * Added by an admin, the person gets member access. Added by a member, they get no access.
 */
export async function addPerson(user: User, input: NewPerson, c?: pg.PoolClient): Promise<Match> {
  const go = async (c: pg.PoolClient) => {
    const username = (input.username ?? "").trim().toLowerCase() || null;
    const name = t(input.name, 200, "The name");
    if (!name) fail("Enter the name.");
    if (username && !isEmail(username)) fail("Enter a college email, such as name@" + (institute.emailDomains[0] ?? "college.edu") + ".");
    if (username && !isCollegeEmail(username, institute.emailDomains)) fail(`Only college emails can be added (${institute.emailDomains.join(", ")}). For someone from outside, type their name instead.`);
    if (user.level !== "admin" && !username) fail("Enter their college email.");
    const type = pickExisting(input.type, await usedTypes(c)) ?? "Faculty";
    if (type === "Faculty" && user.level !== "admin") fail("Only an admin can add faculty. Until then, type the name; it can be linked later.");
    const place = await normPlace(c, t(input.school, 200, "The school"), t(input.department, 200, "The department"));
    if (type === "Faculty" && !place.school && !place.department) fail("Choose a school or a department for a faculty member.");
    if (username && (await row("select 1 from person where username = $1", [username], c))) fail("Someone already has that college email. Search for them instead.");
    const slug = await freeSlug(c, "person", personSlug(name));
    const p = await row<Match>(
      `insert into person (username, slug, name, type, designation, school, department) values ($1, $2, $3, $4, $5, $6, $7)
       returning id, name, username, slug, coalesce(department, school) as place, former`,
      [username, slug, name, type, t(input.designation, 200, "The designation"), place.school, place.department], c);
    if (username) await giveMember(c, user, username);
    await audit(c, user, "add", "person", p!.id, null, { username, name, type, school: place.school, department: place.department });
    return p!;
  };
  return c ? go(c) : tx(go);
}

type PersonInput = {
  version?: string;                 // what the form was opened with
  // Own page: the person or an admin.
  photo?: string | null;            // "" keep, "remove", or a data:image/jpeg;base64 URL
  qualification?: string | null;
  public_email?: string | null;
  bio?: string | null;
  interests?: string | string[] | null;
  links?: Link[];
  other_info?: Info[];
  // Admin only.
  username?: string | null;
  name?: string;
  type?: string;
  designation?: string | null;
  school?: string | null;
  department?: string | null;
  former?: boolean;
};

/** The same limits for the form and a CSV file, so an imported person can still save their page. */
export function checkLists(p: { interests: string[]; links: Link[] }) {
  if (p.links.length > 30) fail("At most 30 links.");
  if (p.links.some((l) => l.label.length > 100 || l.url.length > 1000)) fail("A link is too long.");
  if (p.interests.length > 40 || p.interests.some((s) => s.length > 100)) fail("Too many interests, or one is too long.");
}

const MAX_PHOTO = 200_000;

function photoBytes(v: string) {
  const m = v.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/);
  if (!m) fail("The photo must be a JPEG. Pick the photo again.");
  const buf = Buffer.from(m[1], "base64");
  if (buf.length > MAX_PHOTO) fail("The photo is too big. Pick a smaller one.");
  if (buf[0] !== 0xff || buf[1] !== 0xd8) fail("The photo must be a JPEG. Pick the photo again.");
  return buf;
}

/** Saves a person's page. Fields only an admin may change are ignored for anyone else. */
export async function savePerson(user: User, id: number, input: PersonInput) {
  return tx(async (c) => {
    const before = await row<PersonRow>(`select ${PERSON_COLS} from person where id = $1 for update`, [id], c);
    if (!before) fail("This page was deleted.");
    if (!canEditPerson(user, before)) fail("You can only change your own page.");
    if (input.version && input.version !== before.version) fail("Someone else changed this page while you were editing. Copy your changes, reload the page and try again.");
    const admin = user.level === "admin";
    const options = await personOptions(c);

    const links: Link[] = [];
    for (const l of input.links ?? before.links) {
      if (typeof l.url !== "string" || !l.url.trim()) continue;
      const url = webUrl(l.url);
      if (!url) fail(`"${l.url}" is not a web address. Links start with https://`);
      links.push({ label: pickExisting(l.label, options.links) ?? "Link", url });
    }
    const info: Info[] = [];
    for (const o of input.other_info ?? before.other_info) {
      const title = pickExisting(o.title, options.info);
      const text = (typeof o.text === "string" ? o.text : "").trim().replace(/\r\n/g, "\n");
      if (!text) continue;
      if (!title) fail("Give each item under other info a title, such as Education.");
      if (title.length > 100 || text.length > 20000) fail(`"${title}" is too long.`);
      info.push({ title, text });
    }
    if (info.length > 30) fail("At most 30 items under other info.");
    const interests = Array.isArray(input.interests) ? input.interests.map((s) => s.trim()).filter(Boolean)
      : input.interests === undefined ? before.interests : splitList(input.interests, true);
    checkLists({ interests, links });
    const publicEmail = input.public_email === undefined ? before.public_email : t(input.public_email, 200, "The public email")?.toLowerCase() ?? null;
    if (publicEmail && !isEmail(publicEmail)) fail("The public email is not an email address.");

    let name = before.name, type = before.type, designation = before.designation, school = before.school, department = before.department;
    let username = before.username, former = before.former;
    if (admin) {
      if (input.name !== undefined) name = t(input.name, 200, "The name") ?? fail("Enter the name.");
      if (input.type !== undefined) type = pickExisting(input.type, options.types) ?? "Faculty";
      if (input.designation !== undefined) designation = t(input.designation, 200, "The designation");
      if (input.school !== undefined || input.department !== undefined) {
        ({ school, department } = await normPlace(c,
          input.school === undefined ? school : t(input.school, 200, "The school"),
          input.department === undefined ? department : t(input.department, 200, "The department")));
      }
      if (input.username !== undefined) {
        username = (input.username ?? "").trim().toLowerCase() || null;
        if (username && username !== before.username && !isCollegeEmail(username, institute.emailDomains)) fail(`The college email must end with ${institute.emailDomains.map((d) => "@" + d).join(" or ")}.`);
        if (!username && before.username) fail("A person who had a college email keeps one. Mark them as former instead.");
      }
      if (input.former !== undefined) former = input.former;
    }
    if (type === "Faculty" && !school && !department) fail("Choose a school or a department for a faculty member.");

    const photo = !input.photo ? undefined : input.photo === "remove" ? null : photoBytes(input.photo);
    if (username && (username !== before.username || former !== before.former)) {
      await c.query("lock table access in share row exclusive mode");
    }

    // A changed college email moves their access and what they added (LLD 6).
    if (username !== before.username && before.username && username) {
      if (await row("select 1 from person where username = $1 and id <> $2", [username, id], c)) fail("Someone else already has that college email.");
      if (await row("select 1 from access where username = $1", [username], c)) fail("That email already has access of its own. Set it to Viewer on the Access page first.");
      await c.query("update access set username = $2, sso_id = null where username = $1", [before.username, username]);
      await c.query("update research set added_by = $2 where added_by = $1", [before.username, username]);
    } else if (username && !before.username && !former) {
      await giveMember(c, user, username);
    }
    if (former && !before.former && username) {
      await lastAdminCheck(c, username);
      await c.query("delete from access where username = $1", [username]);
    } else if (!former && before.former && username) {
      // Back again as a member.
      await giveMember(c, user, username);
    }

    await c.query(
      `update person set name = $2, type = $3, designation = $4, school = $5, department = $6, username = $7, former = $8,
         qualification = $9, public_email = $10, bio = $11, interests = $12, links = $13, other_info = $14
         ${photo === undefined ? "" : ", photo = $15"}
       where id = $1`,
      [id, name, type, designation, school, department, username, former,
        input.qualification === undefined ? before.qualification : t(input.qualification, 200, "The qualification"),
        publicEmail,
        input.bio === undefined ? before.bio : t(input.bio, 20000, "The bio"),
        interests, JSON.stringify(links), JSON.stringify(info),
        ...(photo === undefined ? [] : [photo])]);
    const after = await row<PersonRow>(`select ${PERSON_COLS} from person where id = $1`, [id], c);
    await audit(c, user, "edit", "person", id, { ...before, version: undefined }, { ...after, version: undefined });
    return after!;
  });
}

type LinkedItem = { id: number; slug: string; title: string; classification: string; shared: boolean };

/** Items the person is linked to. Shared = someone else from the institute is linked too (outside names don't count). */
async function linkedItems(id: number, db: Db) {
  return rows<LinkedItem>(`
    select r.id, r.slug, r.title, r.classification,
      exists (select 1 from research_person o where o.research_id = r.id and o.person_id <> $1) as shared
    from research r join research_person rp on rp.research_id = r.id and rp.person_id = $1
    order by r.id`, [id], db);
}

/** What deleting this page would do, for the confirm message. */
export async function deleteImpact(id: number) {
  const items = await linkedItems(id, pool());
  return { only: items.filter((i) => !i.shared).length, shared: items.filter((i) => i.shared).length };
}

/**
 * Deletes the page and every item no one else from the institute is on. On shared items the name stays as
 * plain text, like "Not mine". An admin keeps their access.
 */
export async function deletePerson(user: User, id: number) {
  if (user.level !== "admin") fail("Only an admin can delete a page.");
  return tx(async (c) => {
    // Items first, then the person: the same order as saving an item, so the two cannot deadlock.
    await c.query("select 1 from research where id in (select research_id from research_person where person_id = $1) order by id for update", [id]);
    const before = await row<PersonRow>(`select ${PERSON_COLS} from person where id = $1 for update`, [id], c);
    if (!before) fail("This page was already deleted.");
    const items = await linkedItems(id, c);
    const only = items.filter((i) => !i.shared);
    for (const i of only) {
      await c.query("delete from research where id = $1", [i.id]);
      await audit(c, user, "delete", "research", i.id, { slug: i.slug, title: i.title, classification: i.classification, with_person: id }, null);
    }
    await c.query(`update research_person set name = coalesce(name, $2), person_id = null where person_id = $1`, [id, before.name]);
    await c.query("update research set updated_at = now() where id = any($1)", [items.filter((i) => i.shared).map((i) => i.id)]);
    await c.query("delete from access where username = $1 and level = 'member'", [before.username]);
    await c.query("delete from person where id = $1", [id]);
    await audit(c, user, "delete", "person", id, { ...before, version: undefined, deleted_items: only.length, unlinked_items: items.length - only.length }, null);
    return { deleted: only.length, unlinked: items.length - only.length };
  });
}

/** For renaming: every school as a whole, and every department or centre with its school. */
export async function listPlaces() {
  return rows<Place & { people: number }>(`
    select school, department, count(*) as people
    from person
    where school is not null or department is not null
    group by grouping sets ((school), (school, department))
    having (grouping(department) = 1 and school is not null) or (grouping(department) = 0 and department is not null)
    order by school nulls last, grouping(department) desc, department`);
}

/**
 * Renames or moves a school or department for everyone in it, in one step (LLD 6). Returns warnings.
 * kind "school": every person with that school. kind "place": that exact school + department pair.
 */
export async function movePlace(user: User, kind: "school" | "place", from: Place, to: Place) {
  if (user.level !== "admin") fail("Only an admin can rename or move a school or department.");
  return tx(async (c) => {
    const where = kind === "school" ? "school = $1" : "school is not distinct from $1 and department is not distinct from $2";
    const params = kind === "school" ? [from.school] : [from.school, from.department];
    const people = await rows<{ id: number; type: string; department: string | null }>(`select id, type, department from person where ${where} for update`, params, c);
    if (!people.length) fail("Nobody is there any more. Reload the page.");
    // Matched against the other places only, so correcting the capitals of this one still works.
    const others = await rows<Place>(`select distinct school, department from person where not (${where})`, params, c);
    const { school: toSchool, department: toDept } = matchPlace(others, t(to.school, 200, "The school"), kind === "place" ? t(to.department, 200, "The department") : null);
    if (kind === "school") {
      if (people.some((p) => p.type === "Faculty" && !p.department) && !toSchool) fail("Some faculty have only this school. Give them a department first, or keep a school name.");
      await c.query(`update person set school = $2 where ${where}`, [from.school, toSchool]);
    } else {
      if (!toSchool && !toDept && people.some((p) => p.type === "Faculty")) fail("Faculty need a school or a department.");
      await c.query(`update person set school = $3, department = $4 where ${where}`, [...params, toSchool, toDept]);
    }
    await audit(c, user, kind === "school" ? "rename school" : "move department", "place", kind === "school" ? from.school ?? "" : `${from.school ?? ""} / ${from.department ?? ""}`,
      from, kind === "school" ? { school: toSchool } : { school: toSchool, department: toDept });
    const warn: string[] = [];
    if (kind === "place" && toDept) {
      const elsewhere = await rows<{ school: string | null }>("select distinct school from person where department = $1 and school is distinct from $2", [toDept, toSchool], c);
      if (elsewhere.length) warn.push(`"${toDept}" is also a department under ${elsewhere.map((e) => e.school ?? "no school").join(", ")}. They stay separate.`);
    }
    return warn;
  });
}

/** The search behind the people box (LLD 7.1). The first row is linked by itself only when it alone is exact. */
export async function findPeople(q: string, db?: Db) {
  const typed = q.trim().slice(0, 200);
  if (!typed) return { matches: [] as (Match & { exact: boolean })[], linked: null, email: "none" as const };
  const words = nameWords(typed);
  const matches = await rows<Match & { exact: boolean }>(`
    select id, name, username, slug, coalesce(department, school) as place, former,
           coalesce(username = lower($1) or split_part(username, '@', 1) = lower($1), false) as exact
    from person
    where username = lower($1)
       or split_part(username, '@', 1) = lower($1)
       or (cardinality($2::text[]) > 0 and name ilike all ($2::text[]))
    order by exact desc, former, name
    limit 10`, [typed, words], db);
  const exact = matches.filter((m) => m.exact);
  const linked = exact.length === 1 ? exact[0] : null;
  const email = !isEmail(typed) || exact.length ? "none" as const
    : isCollegeEmail(typed, institute.emailDomains) ? "college-new" as const : "outside" as const;
  return { matches, linked, email };
}
