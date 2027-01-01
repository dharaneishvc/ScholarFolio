import type pg from "pg";
import Papa from "papaparse";
import { row, rows, tx } from "./db";
import { audit, fail, messageOf, UserError } from "./errors";
import { institute } from "./institute";
import { addPerson, checkLists, findPeople, normPlace, t as limited, usedTypes } from "./people";
import { cleanResearch, getResearch, researchOptions, saveResearch, type ResearchRow } from "./research";
import { stats } from "./queries";
import { LINK_LABELS } from "@/lib/lists";
import { isCollegeEmail, isEmail, normDoi, parseLinks, pickExisting, splitList, splitRole, toCsv, webUrl } from "@/lib/rules";
import { DETAIL_KEYS, type Link, type PersonRef, type User } from "@/lib/types";

export const csvKinds = {
  people: ["username", "name", "type", "designation", "school", "department", "public_email", "qualification", "interests", "links"],
  research: ["classification", "type", "title", "year", "end_year", "people", "venue", "funded_by", "doi", "abstract", "url", "indexed_in", ...DETAIL_KEYS],
} as const;
export type CsvKind = keyof typeof csvKinds;

const REPORT_COLUMNS = ["classification", "type", "title", "people", "schools", "departments", "year", "end_year", "venue", "funded_by", "doi", "issn", "indexed_in"] as const;

export type ImportReport = { added: number; changed: number; unchanged: number; errors: string[]; warnings: string[]; saved: boolean };

/** has: the column is in the file. A column left out never clears what is already saved. */
type Line = { n: number; get: (col: string) => string; has: (col: string) => boolean };

const blank = (r?: Record<string, unknown>) => !r || Object.values(r).every((v) => !String(v ?? "").trim());

/**
 * Reads CSV text. A leading ' that export added before = + - @ is removed again.
 * Blank lines are left out but still counted, so "Line 12" is row 12 in the spreadsheet.
 */
function readCsv(text: string, kind: CsvKind): { lines: Line[]; errors: string[] } {
  const clean = text.replace(/^\uFEFF/, "");
  const firstLine = clean.split(/\r?\n/, 1)[0];
  const parsed = Papa.parse<Record<string, string>>(clean, {
    header: true, delimiter: [",", ";", "\t"].find((d) => firstLine.includes(d)) ?? ",", transformHeader: (h) => h.trim().toLowerCase().replace(/\s+/g, "_"),
  });
  const errors = parsed.errors.filter((e) => e.row === undefined || !blank(parsed.data[e.row])).slice(0, 5).map((e) => `Line ${(e.row ?? 0) + 2}: ${e.message}`);
  const header = parsed.meta.fields ?? [];
  const required = kind === "people" ? ["username", "name"] : ["classification", "type", "title", "year", "people"];
  const missing = required.filter((c) => !header.includes(c));
  if (missing.length) errors.push(`Missing columns: ${missing.join(", ")}. The first line must be: ${csvKinds[kind].join(",")}`);
  const lines = parsed.data.map((r, i) => ({ r, n: i + 2 })).filter(({ r }) => !blank(r)).map(({ r, n }) => ({
    n,
    get: (col: string) => (r[col] ?? "").trim().replace(/^'(?=[=+\-@])/, ""),
    has: (col: string) => header.includes(col),
  }));
  if (!lines.length && !missing.length) errors.push("The file has no rows.");
  if (lines.length > 20000) errors.push("The file has more than 20,000 rows. Split it into smaller files.");
  return { lines, errors };
}

class LineError extends Error {}
function bad(msg: string): never {
  throw new LineError(msg);
}

/** Runs the whole import in one transaction. Preview rolls it back; save keeps it only when there are no errors. */
export async function importCsv(user: User, kind: CsvKind, text: string, commit: boolean): Promise<ImportReport> {
  if (user.level !== "admin") fail("Only an admin can import.");
  if (!Object.hasOwn(csvKinds, kind)) fail("Choose what the file contains.");
  const { lines, errors } = readCsv(text, kind);
  const report: ImportReport = { added: 0, changed: 0, unchanged: 0, errors, warnings: [], saved: false };
  if (errors.length) return report;
  const Rollback = Symbol("rollback");
  try {
    await tx(async (c) => {
      const each: Each = async (line, fn) => {
        try {
          await c.query("savepoint line");
          const warn = await fn();
          for (const w of warn ?? []) report.warnings.push(`Line ${line.n}: ${w}`);
          await c.query("release savepoint line");
        } catch (e) {
          await c.query("rollback to savepoint line");
          report.errors.push(`Line ${line.n}: ${e instanceof LineError || e instanceof UserError ? e.message : messageOf(e)}`);
          if (report.errors.length >= 200) throw new LineError("Too many errors; stopped.");
        }
      };
      await (kind === "people" ? importPeople : importResearch)(c, user, lines, report, each);
      if (!commit || report.errors.length) throw Rollback;
      await audit(c, user, "import", "import", kind, null, { added: report.added, changed: report.changed, rows: lines.length });
    });
    report.saved = true;
  } catch (e) {
    if (e !== Rollback) {
      if (e instanceof LineError) report.errors.push(e.message);
      else throw e;
    }
  }
  return report;
}

type Each = (line: Line, fn: () => Promise<string[] | void>) => Promise<void>;
type Importer = (c: pg.PoolClient, user: User, lines: Line[], r: ImportReport, each: Each) => Promise<void>;

type Existing = { id: number; username: string | null; name: string; type: string; designation: string | null; school: string | null; department: string | null; public_email: string | null; qualification: string | null; interests: string[]; links: Link[] };

/** People by username. Empty cells for what a person fills in themselves keep what is on their page. */
const importPeople: Importer = async (c, user, lines, r, each) => {
  const seen = new Set<string>();
  for (const line of lines) {
    await each(line, async () => {
      const warn: string[] = [];
      const username = line.get("username").toLowerCase() || null;
      const name = limited(line.get("name"), 200, "The name") ?? bad("name is empty.");
      if (username && !isCollegeEmail(username, institute.emailDomains)) bad(`${username} is not a college email (${institute.emailDomains.join(", ")}).`);
      // Someone who never had an email is exported without one, and found again by name and place.
      const found = await rows<Existing>(`
        select id, username, name, type, designation, school, department, public_email, qualification, interests, links from person
        where username = $1 or ($1::text is null and username is null and name = $2 and school is not distinct from $3 and department is not distinct from $4)`,
        [username, name, line.get("school") || null, line.get("department") || null], c);
      if (!username && found.length !== 1) bad("username is empty. A person is found by their college email, or without one by the exact name, school and department.");
      const old = found.at(0);
      const key = username ?? `#${old!.id}`;
      if (seen.has(key)) bad(`${username ?? name} appears twice in the file.`);
      seen.add(key);
      const given = (col: "designation" | "school" | "department") => (line.has(col) ? limited(line.get(col), 200, `The ${col}`) : old?.[col] ?? null);
      const { school, department } = await normPlace(c, given("school"), given("department"));
      const type = pickExisting(limited(line.get("type"), 100, "The type"), await usedTypes(c)) ?? old?.type ?? "Faculty";
      if (type === "Faculty" && !school && !department) bad("A faculty member needs a school or a department.");
      const publicEmail = limited(line.get("public_email"), 200, "The public email")?.toLowerCase() ?? null;
      if (publicEmail && !isEmail(publicEmail)) bad(`public_email "${publicEmail}" is not an email.`);
      const links = parseLinks(line.get("links")).map((l) => ({ label: pickExisting(l.label, LINK_LABELS)!, url: webUrl(l.url) ?? bad(`"${l.url}" is not a web address.`) }));
      const interests = splitList(line.get("interests"));
      if (department) {
        const other = await rows<{ school: string | null }>("select distinct school from person where lower(department) = lower($1) and school is distinct from $2 and username is distinct from $3", [department, school, username], c);
        if (other.length) warn.push(`"${department}" is also under ${other.map((o) => o.school ?? "no school").join(", ")}. Check it is not mistyped.`);
      }

      const next = {
        name, type, designation: given("designation"), school, department,
        public_email: publicEmail ?? old?.public_email ?? null,
        qualification: limited(line.get("qualification"), 200, "The qualification") ?? old?.qualification ?? null,
        interests: interests.length ? interests : old?.interests ?? [],
        links: links.length ? links : old?.links ?? [],
      };
      checkLists(next);
      const content = (x: typeof next) => JSON.stringify([x.name, x.type, x.designation, x.school, x.department, x.public_email, x.qualification, x.interests, x.links.map((l) => [l.label, l.url])]);
      if (old && content(old) === content(next)) { r.unchanged++; return warn; }
      const id = old?.id ?? (await addPerson(user, { username, ...next }, c)).id;
      if (old) r.changed++; else r.added++;
      await c.query(
        `update person set name = $2, type = $3, designation = $4, school = $5, department = $6, public_email = $7, qualification = $8, interests = $9, links = $10
         where id = $1`, [id, next.name, next.type, next.designation, next.school, next.department, next.public_email, next.qualification, next.interests, JSON.stringify(next.links)]);
      if (old) await audit(c, user, "import", "person", id, old, next);
      return warn;
    });
  }
};

/** Items by DOI, or else by classification, title and year. The people cell works like the form. A column left out keeps what is saved (LLD 9). */
const importResearch: Importer = async (c, user, lines, r, each) => {
  const options = await researchOptions(c);
  const seen = new Set<string>();
  for (const line of lines) {
    await each(line, async () => {
      const warn: string[] = [];
      const classification = pickExisting(line.get("classification"), ["Publication", "Project"]);
      if (classification !== "Publication" && classification !== "Project") bad("classification must be Publication or Project.");
      const doiCell = line.get("doi");
      const doi = doiCell ? normDoi(doiCell) ?? bad(`"${doiCell}" is not a DOI.`) : null;
      const key = doi ?? `${classification}|${line.get("title").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "")}|${line.get("year")}`;
      if (seen.has(key)) bad("The same item appears twice in the file.");
      seen.add(key);

      let existing: { slug: string } | undefined;
      if (doi) {
        existing = await row<{ slug: string }>("select slug from research where doi = $1", [doi], c);
      } else {
        const matches = await rows<{ slug: string; doi: string | null }>(
          "select slug, doi from research where classification = $1 and title_key = lower(regexp_replace($2, '[^[:alnum:]]+', '', 'g')) and year = $3::int limit 2",
          [classification, line.get("title"), /^\d{4}$/.test(line.get("year")) ? line.get("year") : "0"], c);
        if (matches.length > 1) bad("More than one item has this title and year. Supply its DOI or edit the item in the app.");
        if (matches[0]?.doi) bad(`Supply the existing DOI ${matches[0].doi} to update this item.`);
        [existing] = matches;
      }
      const old = existing ? await getResearch(existing.slug, c) : null;

      // Someone without an email is exported by name. The same name on the same item keeps its link.
      const noEmail = new Map((old?.people ?? []).filter((p) => p.person_id && !p.username).map((p) => [p.name.replace(/\s+/g, " "), p.person_id]));
      const people: PersonRef[] = [];
      for (const entry of splitList(line.get("people"))) {
        const { who, role } = splitRole(entry);
        if (isEmail(who)) {
          const p = await row<{ id: number }>("select id from person where username = $1", [who.toLowerCase()], c);
          if (!p) bad(`${who} is not in the people list. Add them first, or write their name instead of the email.`);
          people.push({ person_id: p.id, name: null, role });
        } else if (noEmail.has(who)) {
          people.push({ person_id: noEmail.get(who)!, name: null, role });
          noEmail.delete(who);
        } else {
          const f = await findPeople(who, c);
          if (f.matches.length) warn.push(`"${who}" is plain text, but matches ${f.matches.slice(0, 3).map((m) => m.username ?? m.name).join(", ")}. Use the email to link.`);
          people.push({ person_id: null, name: who, role });
        }
      }
      // The file has the email for a linked person; a name printed differently on the item is kept.
      const printed = new Map((old?.people ?? []).filter((p) => p.person_id && p.printed).map((p) => [p.person_id!, p.printed!]));
      for (const p of people) if (p.person_id && printed.has(p.person_id)) p.name = printed.get(p.person_id)!;
      const given = <K extends "end_year" | "abstract" | "url" | "venue" | "doi" | "indexed_in" | "funded_by">(col: K): string | ResearchRow[K] | null =>
        line.has(col) ? line.get(col) : old?.[col] ?? null;
      const input = {
        id: old?.id ?? null, classification, type: line.get("type"), title: line.get("title"), year: line.get("year"), people,
        end_year: given("end_year"), abstract: given("abstract"), url: given("url"), venue: given("venue"),
        doi: given("doi"), indexed_in: given("indexed_in"), funded_by: given("funded_by"),
        details: Object.fromEntries(DETAIL_KEYS.map((k) => [k, line.has(k) ? line.get(k) : old?.details[k] ?? ""])),
      };
      const v = await cleanResearch(input, c, options);
      if (old) {
        const canon = (o: object) => JSON.stringify(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
        const pick = (x: Omit<typeof v, "people">, ppl: PersonRef[]) => JSON.stringify([x.classification, x.type, x.title, x.year, x.end_year, x.abstract, x.url, x.venue, x.doi, x.indexed_in, x.funded_by, canon(x.details), ppl.map((p) => [p.person_id, p.name, p.role])]);
        const oldPeople = old.people.map((p) => ({ person_id: p.person_id, name: p.person_id ? p.printed : p.name, role: p.role }));
        if (pick(v, v.people) === pick(old, oldPeople)) { r.unchanged++; return warn; }
      }
      const saved = await saveResearch(user, input, c, v);
      if (old) r.changed++; else r.added++;
      return [...warn, ...saved.warnings.filter((w) => !w.startsWith("Moved"))];
    });
  }
};

export async function exportCsv(kind: CsvKind) {
  if (kind === "people") {
    const list = await rows<{ username: string | null; name: string; type: string; designation: string | null; school: string | null; department: string | null; public_email: string | null; qualification: string | null; interests: string[]; links: Link[] }>(
      "select username, name, type, designation, school, department, public_email, qualification, interests, links from person order by school nulls last, department nulls first, name");
    return toCsv(csvKinds.people, list.map((p) => [p.username, p.name, p.type, p.designation, p.school, p.department, p.public_email, p.qualification, p.interests.join("; "), p.links.map((l) => `${l.label}: ${l.url}`).join("; ")]));
  }
  const list = await rows<{ classification: string; type: string; title: string; year: number; end_year: number | null; people: string; venue: string | null; funded_by: string | null; doi: string | null; abstract: string | null; url: string | null; indexed_in: string[]; details: Record<string, string> }>(`
    select r.classification, r.type, r.title, r.year, r.end_year,
      (select string_agg(coalesce(x.username, a.name, x.name) || coalesce(': ' || a.role, ''), '; ' order by a.position)
       from research_person a left join person x on x.id = a.person_id where a.research_id = r.id) as people,
      r.venue, r.funded_by, r.doi, r.abstract, r.url, r.indexed_in, r.details
    from research r order by r.classification desc, r.year desc, r.title`);
  return toCsv(csvKinds.research, list.map((r) => [r.classification, r.type, r.title, r.year, r.end_year, r.people, r.venue, r.funded_by, r.doi, r.abstract, r.url, r.indexed_in.join("; "), ...DETAIL_KEYS.map((k) => r.details[k] ?? "")]));
}

/** The list for a report: every item with its people, schools and departments. Anyone can download it. */
export async function reportCsv(from: number | null, to: number | null) {
  const list = await rows<{ classification: string; type: string; title: string; people: string; schools: string | null; departments: string | null; year: number; end_year: number | null; venue: string | null; funded_by: string | null; doi: string | null; issn: string | null; indexed_in: string[] }>(`
    select r.classification, r.type, r.title,
      (select string_agg(coalesce(a.name, x.name) || coalesce(' (' || a.role || ')', ''), '; ' order by a.position)
       from research_person a left join person x on x.id = a.person_id where a.research_id = r.id) as people,
      (select string_agg(distinct x.school, '; ') from research_person a join person x on x.id = a.person_id where a.research_id = r.id) as schools,
      (select string_agg(distinct x.department, '; ') from research_person a join person x on x.id = a.person_id where a.research_id = r.id) as departments,
      r.year, r.end_year, r.venue, r.funded_by, r.doi, r.details ->> 'issn' as issn, r.indexed_in
    from research r
    where ($1::int is null or r.year >= $1) and ($2::int is null or r.year <= $2)
    order by r.classification desc, r.year desc, r.title`, [from, to]);
  return toCsv(REPORT_COLUMNS, list.map((r) => [r.classification, r.type, r.title, r.people, r.schools, r.departments, r.year, r.end_year, r.venue, r.funded_by, r.doi, r.issn, r.indexed_in.join("; ")]));
}

export async function statsCsv(from: number | null, to: number | null) {
  const list = await stats(from, to);
  return toCsv(["level", "school", "department", "classification", "year", "type", "total"], list.map((s) => [s.level, s.school, s.department, s.classification, s.year, s.type, s.total]));
}
