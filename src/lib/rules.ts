// Pure rules, used on the server, in the browser and in tests. No database here.

/** "Dr. Asha Menon" becomes "Asha Menon". Same as the sort on the main page (LLD 7.5). */
export function stripTitles(name: string) {
  return name.trim().replace(/^((dr|prof|mrs|mr|ms)[. ]+)+/i, "").trim();
}

/** Small letters, digits and dashes. Empty when nothing is left, such as a title only in Malayalam. */
function slugify(s: string) {
  return s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/** At most `max` characters, cut at a dash so no word is cut in half. */
function shorten(slug: string, max = 80) {
  if (slug.length <= max) return slug;
  const cut = slug.slice(0, max + 1);
  const at = cut.lastIndexOf("-");
  return (at > 20 ? cut.slice(0, at) : cut.slice(0, max)).replace(/-$/, "");
}

export function personSlug(name: string) {
  return shorten(slugify(stripTitles(name))) || "person";
}

/** From the title; "publication-2024" when the title has no English letters (LLD 7.10). */
export function researchSlug(title: string, classification: string, year: number) {
  return shorten(slugify(title)) || `${classification.toLowerCase() === "project" ? "project" : "publication"}-${year}`;
}

/** The next free address: "x", then "x-2", "x-3"... `taken` are the addresses that start with the base. */
export function nextSlug(base: string, taken: readonly string[]) {
  const set = new Set(taken);
  if (!set.has(base)) return base;
  for (let n = 2; ; n++) if (!set.has(`${base}-${n}`)) return `${base}-${n}`;
}

/** One form for every DOI: lower case, without https://doi.org/ or doi:. Null when it is not a DOI. */
export function normDoi(raw: string | null | undefined) {
  const s = (raw ?? "").trim().toLowerCase()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//, "")
    .replace(/^doi:\s*/, "")
    .replace(/\s+/g, "");
  return /^10\.\d{4,9}\/\S+$/.test(s) ? s : null;
}

/** "linkedin.com/in/x" becomes "https://linkedin.com/in/x". Null when it is not a web address. */
export function webUrl(raw: string) {
  let s = raw.trim();
  if (!s) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = `https://${s.replace(/^\/+/, "")}`;
  try {
    const u = new URL(s);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    if (!u.hostname.includes(".") && u.hostname !== "localhost") return null;
    return u.toString();
  } catch {
    return null;
  }
}

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function isEmail(s: string) {
  return EMAIL_RE.test(s.trim());
}

/** Only the college's own domains, exactly: "sample.edu" does not accept "evil-sample.edu". */
export function isCollegeEmail(s: string, domains: readonly string[]) {
  const e = s.trim().toLowerCase();
  if (!isEmail(e)) return false;
  const d = e.slice(e.lastIndexOf("@") + 1);
  return domains.some((x) => x.toLowerCase() === d);
}

/** Sign-in: a college email, or one on the access list. With no domains set, any email. */
export function maySignIn(email: string, domains: readonly string[], listed: boolean) {
  return listed || !domains.length || isCollegeEmail(email, domains);
}

/** Words for `name ilike all (...)`: no dots, commas or titles, with % and _ taken literally (LLD 7.1). */
export function nameWords(q: string) {
  return q.replace(/[.,;:()]/g, " ").split(/\s+/)
    .filter((w) => w && !/^(dr|prof|mr|mrs|ms)$/i.test(w))
    .map(contains);
}

/** "2023", "2023 - now" for a running project, "2021 - 2024". */
export function yearsLabel(year: number, endYear: number | null | undefined, classification: string) {
  if (classification !== "Project") return String(year);
  if (endYear === null || endYear === undefined) return `${year} - now`;
  return endYear === year ? String(year) : `${year} - ${endYear}`;
}

/** "journal article" typed when "Journal Article" exists picks "Journal Article", so the same value is not added twice. */
export function pickExisting(value: string | null | undefined, existing: readonly string[]): string | null {
  const v = String(value ?? "").trim().replace(/\s+/g, " ");
  if (!v) return null;
  const key = v.toLowerCase();
  return existing.find((e) => e.toLowerCase() === key) ?? v;
}

/** Starting list first, then every other value in use, without the same value twice. */
export function mergeList(start: readonly string[], used: readonly (string | null)[]) {
  const seen = new Set(start.map((s) => s.toLowerCase()));
  const extra = used.filter((u): u is string => !!u && !seen.has(u.toLowerCase()) && (seen.add(u.toLowerCase()), true));
  return [...start, ...extra.sort((a, b) => a.localeCompare(b))];
}

/** "a; b;; c" becomes ["a", "b", "c"]. Commas also separate, for interests typed either way. */
export function splitList(s: string | null | undefined, commas = false) {
  return (s ?? "").split(commas ? /[;,]/ : /;/).map((x) => x.trim().replace(/\s+/g, " ")).filter(Boolean);
}

/** "asha@college.edu: Corresponding Author" becomes { who: "asha@college.edu", role: "Corresponding Author" }. */
export function splitRole(entry: string) {
  const at = entry.indexOf(":");
  if (at < 0) return { who: entry.trim(), role: null };
  return { who: entry.slice(0, at).trim(), role: entry.slice(at + 1).trim() || null };
}

/** "LinkedIn: https://...; https://x.org" in a CSV cell. A link without a label is called "Link". */
export function parseLinks(cell: string | null | undefined) {
  return splitList(cell).map((part) => {
    const m = part.match(/^([^:]+?):\s*(.+)$/);
    if (!m || /^https?$/i.test(m[1].trim()) || /^\/\//.test(m[2])) return { label: "Link", url: part };
    return { label: m[1].trim(), url: m[2].trim() };
  });
}

/** Only for paths on this site, so a link cannot send people elsewhere after sign-in. Read the way a browser reads it. */
export function safeNext(next: string | null | undefined) {
  const here = "http://this.site";
  const url = next?.startsWith("/") && URL.canParse(next, here) ? new URL(next, here) : null;
  return url?.origin === here ? url.pathname + url.search + url.hash : "/me";
}

/** A CSV cell that Excel would run as a formula gets a leading quote. */
export function safeCell(v: unknown) {
  const s = v === null || v === undefined ? "" : String(v);
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
}

export function toCsv(header: readonly string[], data: readonly (readonly unknown[])[]) {
  const cell = (v: unknown) => {
    const s = safeCell(v);
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [header, ...data].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

export type Place = { school: string | null; department: string | null };
export const placeKey = (p: Place) => `${p.school ?? ""}|${p.department ?? ""}`;

// An omitted school matches all schools; null matches people without a school.
export type PlaceFilter = { school?: string | null; department?: string };

export function readPlaceFilter(params: Record<string, string | string[] | undefined>): PlaceFilter {
  return { school: params.noSchool === "1" ? null : one(params.school) || undefined, department: one(params.department) || undefined };
}

export function placeNames(places: readonly Place[], field: keyof Place, school?: string | null) {
  return [...new Set(places
    .filter((p) => school === undefined || p.school === school)
    .map((p) => p[field]).filter((name): name is string => !!name))]
    .sort((a, b) => a.localeCompare(b));
}

/** A typed school or department joins the one already in use, whatever its capitals. Departments match only within their school. */
export function matchPlace(used: readonly Place[], school: string | null, department: string | null): Place {
  const match = (name: string | null, names: string[]) => (name && names.includes(name) ? name : pickExisting(name, names));
  const found = match(school, placeNames(used, "school"));
  return { school: found, department: match(department, placeNames(used, "department", found)) };
}

/**
 * Heading ids on the main page, such as "computer-science", so /#computer-science opens there.
 * People with a school and no department sit under the school heading. A department name used
 * under two schools gets the school in its id, so both stay separate.
 */
export function placeIds(places: readonly Place[]) {
  const base = (p: Place) => slugify(p.department ?? p.school ?? "") || "other";
  const count = new Map<string, number>();
  for (const p of places) count.set(base(p), (count.get(base(p)) ?? 0) + (p.department ? 1 : 0));
  return new Map(places.map((p) => {
    const b = base(p);
    const clash = p.department && ((count.get(b) ?? 0) > 1 || places.some((o) => !o.department && o.school && slugify(o.school) === b));
    return [placeKey(p), clash ? slugify(`${p.school ?? "other"} ${p.department}`) : b];
  }));
}

/** Markdown as plain words on one line, for link previews. */
export function plainText(markdown: string, max = 200) {
  const s = markdown.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/<[^>]*>/g, " ").replace(/^\s*(#{1,6}|[-*+>]|\d+\.)\s+/gm, "")
    .replace(/[*`~|]+/g, "").replace(/\b_+|_+\b/g, "").replace(/\s+/g, " ").trim();
  const letters = [...s]; // not half of an emoji
  return letters.length > max ? `${letters.slice(0, max - 1).join("").trimEnd()}…` : s;
}

/** One value from the address, cut to a sensible length. Missing or repeated values count as empty. */
export function one(v: string | string[] | undefined, max = 200) {
  return typeof v === "string" ? v.slice(0, max) : "";
}

/** A page number from the address. Anything else means the first page. */
export function pageNo(v: string | string[] | undefined) {
  return /^[1-9]\d{0,5}$/.test(one(v)) ? Number(v) : 1;
}

/** An id from the address. 0 is never used, so a mistyped address is "not found" and not an error. */
export function idFrom(v: string) {
  return /^\d{1,9}$/.test(v) ? Number(v) : 0;
}

/** For ILIKE: finds the text anywhere, with % and _ taken as typed. */
export function contains(s: string) {
  return `%${s.trim().replace(/[\\%_]/g, "\\$&")}%`;
}

/** After "Fill from DOI": the signed-in person stays linked, on the first author line that lists them, or else at the end. */
export function keepMe<T extends { person_id: number | null; matches: { id: number }[] }>(authors: T[], me: T): T[] {
  const i = authors.findIndex((p) => p.matches.some((m) => m.id === me.person_id));
  return i < 0 ? [...authors, me] : authors.map((p, n) => (n === i ? { ...p, person_id: me.person_id } : p));
}
