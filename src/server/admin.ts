import { row, rows, tx, type Db } from "./db";
import { audit, fail } from "./errors";
import { contains, isEmail, type PlaceFilter } from "@/lib/rules";
import type { User } from "@/lib/types";

type AccessRow = { username: string; level: "member" | "admin"; signed_in: boolean; slug: string | null; name: string | null };

/** Lists only people above viewer. Anyone not listed is a viewer. */
export async function listAccess(q = "", page = 1) {
  const list = await rows<AccessRow>(`
    select a.username, a.level, a.sso_id is not null as signed_in, x.slug, x.name
    from access a left join person x on x.username = a.username
    where a.username ilike $1 or x.name ilike $1
    order by a.level, a.username limit 101 offset $2`, [contains(q), (page - 1) * 100]);
  return { list: list.slice(0, 100), more: list.length > 100 };
}

/** Call with `access` locked, before someone stops being an admin. */
export async function lastAdminCheck(c: Db, username: string) {
  const a = await row<{ level: string }>("select level from access where username = $1", [username], c);
  if (a?.level !== "admin") return;
  const other = await row("select 1 from access where level = 'admin' and username <> $1 limit 1", [username], c);
  if (!other) fail("This is the last admin. Make someone else an admin first.");
}

/**
 * Sets one person's level. Viewer deletes their row. The last admin cannot be lowered.
 * add: from the "Add a person" form, which must not quietly change someone already in the list.
 */
export async function saveAccess(user: User, input: { username: string; level: string; add?: boolean }) {
  if (user.level !== "admin") fail("Only an admin can change access.");
  const username = input.username.trim().toLowerCase();
  if (!isEmail(username) || username.length > 200) fail("Enter the college email the person signs in with.");
  const level = input.level;
  if (level !== "viewer" && level !== "member" && level !== "admin") fail("Choose viewer, member or admin.");
  if (input.add && level === "viewer") fail("Choose member or admin.");
  return tx(async (c) => {
    await c.query("lock table access in share row exclusive mode");
    const before = await row<{ level: string }>("select level from access where username = $1", [username], c);
    if (input.add && before) fail(`${username} is already in the list. Search for them below to change their level.`);
    if (level === "viewer") {
      if (!before) fail(`${username} is already a viewer.`);
      await lastAdminCheck(c, username);
      await c.query("delete from access where username = $1", [username]);
      await audit(c, user, "remove access", "access", username, { username, level: before.level }, null);
      return;
    }
    if (level !== "admin") await lastAdminCheck(c, username);
    await c.query(
      `insert into access (username, level) values ($1, $2)
       on conflict (username) do update set level = excluded.level`, [username, level]);
    await audit(c, user, before ? "change access" : "give access", "access", username, before ? { username, ...before } : null, { username, level });
  });
}

type LogRow = { id: number; at: Date; username: string; action: string; entity: string; entity_id: string; label: string | null; href: string | null; before: unknown; after: unknown };

export async function listLog(filter: { entity: string; username: string; q: string; page: number }) {
  const list = await rows<LogRow>(`
    select l.id, l.at, l.username, l.action, l.entity, l.entity_id,
           coalesce(r.title, x.name, l.after ->> 'title', l.before ->> 'title', l.after ->> 'name', l.before ->> 'name') as label,
           coalesce('/research/' || r.slug, '/people/' || x.slug) as href,
           l.before, l.after
    from audit_log l
    left join research r on l.entity = 'research' and r.id::text = l.entity_id
    left join person x on l.entity = 'person' and x.id::text = l.entity_id
    where ($1::text is null or l.entity = $1)
      and ($2::text is null or l.username = $2)
      and ($3::text is null or coalesce(r.title, x.name, l.after ->> 'title', l.before ->> 'title', l.after ->> 'name', l.before ->> 'name', l.entity_id) ilike $3)
    order by l.id desc limit 51 offset $4`,
    [filter.entity || null, filter.username.trim().toLowerCase() || null, filter.q ? contains(filter.q) : null, (filter.page - 1) * 50]);
  return { list: list.slice(0, 50), more: list.length > 50 };
}

type AdminPerson = { id: number; slug: string; name: string; username: string | null; type: string; designation: string | null; school: string | null; department: string | null; former: boolean; items: number; level: string | null };

export async function adminPeople(q: string, type: string, page: number, filter: PlaceFilter) {
  const list = await rows<AdminPerson>(`
    select x.id, x.slug, x.name, x.username, x.type, x.designation, x.school, x.department, x.former,
           (select count(*) from research_person a where a.person_id = x.id) as items, a.level
    from person x left join access a on a.username = x.username
    where concat_ws(' ', x.name, x.username, x.department, x.school) ilike all ($1::text[])
      and ($2 = '' or x.type = $2)
      and (not $4::boolean or x.school is not distinct from $5::text)
      and ($6::text is null or x.department = $6)
    order by x.former, regexp_replace(lower(x.name), '^((dr|prof|mrs|mr|ms)[. ]+)+', ''), x.id limit 101 offset $3`,
    [q.trim().split(/\s+/).map(contains), type, (page - 1) * 100, filter.school !== undefined, filter.school ?? null, filter.department ?? null]);
  return { list: list.slice(0, 100), more: list.length > 100 };
}
