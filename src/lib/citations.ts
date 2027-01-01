// IEEE, APA and BibTeX, made from the fields so they always match the page (LLD 7.9).
// People with the role Editor are given as editors, everyone else as authors.
import { stripTitles } from "./rules";
import type { Details } from "./types";

type CiteInput = {
  type: string;
  title: string;
  year: number;
  venue: string | null;
  doi: string | null;
  url: string | null;
  details: Details;
  people: { name: string; role: string | null }[];
};

type Name = { given: string[]; family: string };

/** "Dr. Asha Vinodini Menon" → given [Asha, Vinodini], family Menon. "Menon, Asha" works too. */
function splitName(full: string): Name {
  const s = stripTitles(full).replace(/\s+/g, " ").trim();
  if (s.includes(",")) {
    const [family, given] = s.split(",", 2).map((x) => x.trim());
    return { family, given: given ? given.split(" ").filter(Boolean) : [] };
  }
  const parts = s.split(" ").filter(Boolean);
  if (parts.length <= 1) return { family: parts[0] ?? "", given: [] };
  return { family: parts[parts.length - 1], given: parts.slice(0, -1) };
}

const initials = (given: string[]) =>
  given.map((g) => g.split("-").map((p) => `${p.charAt(0).toUpperCase()}.`).join("-")).join(" ");

function joinIeee(names: string[]) {
  if (names.length <= 2) return names.join(" and ");
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
}

function joinApa(names: string[]) {
  if (names.length <= 1) return names.join("");
  if (names.length === 2) return `${names[0]}, & ${names[1]}`;
  return `${names.slice(0, -1).join(", ")}, & ${names[names.length - 1]}`;
}

function split(c: CiteInput) {
  const editors = c.people.filter((p) => p.role === "Editor").map((p) => splitName(p.name));
  const authors = c.people.filter((p) => p.role !== "Editor").map((p) => splitName(p.name));
  return { authors, editors };
}

const ieeeName = (n: Name) => [initials(n.given), n.family].filter(Boolean).join(" ");
const apaName = (n: Name) => [n.family, initials(n.given)].filter(Boolean).join(", ");
const pagesText = (p?: string) => (p ? p.replace(/\s*-+\s*/, "–") : "");
const end = (s: string) => (/[.?!]$/.test(s) ? s : `${s}.`);

export function ieee(c: CiteInput) {
  const { authors, editors } = split(c);
  const d = c.details;
  const who = joinIeee(authors.map(ieeeName));
  const eds = editors.length ? `${joinIeee(editors.map(ieeeName))}, Ed${editors.length > 1 ? "s" : ""}.` : "";
  const pages = d.pages ? (d.pages.includes("-") ? `pp. ${pagesText(d.pages)}` : `p. ${d.pages}`) : "";
  const doi = c.doi ? `doi: ${c.doi}` : "";
  const parts: string[] = [];
  const quoted = `"${c.title},"`;
  switch (c.type) {
    case "Journal Article":
    case "Magazine Article":
      parts.push(quoted, [c.venue, d.volume && `vol. ${d.volume}`, d.issue && `no. ${d.issue}`, pages, String(c.year), doi].filter(Boolean).join(", "));
      break;
    case "Conference Paper":
      parts.push(quoted, [c.venue && `in ${c.venue}`, d.publisher, String(c.year), pages, doi].filter(Boolean).join(", "));
      break;
    case "Book Chapter":
      parts.push(quoted, [c.venue && `in ${c.venue}`, eds].filter(Boolean).join(", "), [d.publisher, String(c.year), pages, doi].filter(Boolean).join(", "));
      break;
    case "Book":
    case "Conference Proceedings":
      parts.push(`${c.title}.`, eds, [d.publisher, String(c.year), doi].filter(Boolean).join(", "));
      break;
    case "Patent":
      parts.push(quoted, [d.patent_no && `Patent ${d.patent_no}`, String(c.year)].filter(Boolean).join(", "));
      break;
    case "Thesis":
      parts.push(quoted, ["Thesis", d.publisher, String(c.year)].filter(Boolean).join(", "));
      break;
    default:
      parts.push(quoted, [c.venue, d.publisher, String(c.year), doi].filter(Boolean).join(", "));
  }
  const body = parts.filter(Boolean).join(" ").replace(/,"$/, '."');
  const link = !c.doi && c.url ? ` [Online]. Available: ${c.url}` : "";
  return `${who ? `${who}, ` : ""}${/[.?!]"?$/.test(body) ? body : `${body}.`}${link}`;
}

export function apa(c: CiteInput) {
  const { authors, editors } = split(c);
  const d = c.details;
  const lead = authors.length ? joinApa(authors.map(apaName)) : editors.length ? `${joinApa(editors.map(apaName))} (Ed${editors.length > 1 ? "s" : ""}.)` : "";
  const year = `(${c.year}).`;
  const doi = c.doi ? `https://doi.org/${c.doi}` : c.url ?? "";
  let source = "";
  switch (c.type) {
    case "Journal Article":
    case "Magazine Article": {
      const vol = d.volume ? `${d.volume}${d.issue ? `(${d.issue})` : ""}` : d.issue ? `(${d.issue})` : "";
      source = [c.venue, vol, pagesText(d.pages)].filter(Boolean).join(", ");
      break;
    }
    case "Book Chapter": {
      const eds = editors.length ? `In ${joinApa(editors.map((n) => [initials(n.given), n.family].filter(Boolean).join(" ")))} (Ed${editors.length > 1 ? "s" : ""}.), ` : "In ";
      source = c.venue ? `${eds}${c.venue}${d.pages ? ` (pp. ${pagesText(d.pages)})` : ""}. ${d.publisher ?? ""}`.trim() : d.publisher ?? "";
      break;
    }
    case "Book":
    case "Conference Proceedings":
    case "Report":
    case "Thesis":
      source = d.publisher ?? "";
      break;
    default:
      source = [c.venue, d.publisher].filter(Boolean).join(". ");
  }
  return [lead && end(lead), year, end(c.title), source && end(source), doi].filter(Boolean).join(" ");
}

const bibTypes: Record<string, string> = {
  "Journal Article": "article",
  "Magazine Article": "article",
  "Conference Paper": "inproceedings",
  "Conference Proceedings": "proceedings",
  "Book Chapter": "incollection",
  Book: "book",
  Thesis: "phdthesis",
  Report: "techreport",
};

const bibEscape = (s: string) => s.replace(/[{}]/g, "").replace(/([&%$#_])/g, "\\$1");

export function bibtex(c: CiteInput) {
  const { authors, editors } = split(c);
  const d = c.details;
  const kind = bibTypes[c.type] ?? "misc";
  const first = authors[0] ?? editors[0];
  const word = c.title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9 ]/g, "").split(" ").find((w) => w.length > 3) ?? "";
  const key = `${(first?.family ?? "anon").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "") || "anon"}${c.year}${word}`;
  const nameList = (ns: Name[]) => ns.map((n) => [n.family, n.given.join(" ")].filter(Boolean).join(", ")).join(" and ");
  const venueField = kind === "article" ? "journal" : kind === "inproceedings" || kind === "incollection" ? "booktitle" : kind === "misc" ? "howpublished" : null;
  const fields: [string, string | undefined | null][] = [
    ["title", c.title],
    ["author", authors.length ? nameList(authors) : null],
    ["editor", editors.length ? nameList(editors) : null],
    [venueField ?? "", venueField ? c.venue : null],
    [kind === "techreport" ? "institution" : kind === "phdthesis" ? "school" : "publisher", d.publisher],
    ["year", String(c.year)],
    ["volume", d.volume],
    ["number", d.issue ?? d.patent_no],
    ["pages", d.pages?.replace(/\s*-+\s*/, "--")],
    ["issn", d.issn],
    ["isbn", d.isbn],
    ["doi", c.doi],
    ["url", c.doi ? null : c.url],
    ["note", kind === "misc" && !["Preprint"].includes(c.type) ? c.type : null],
  ];
  const body = fields.filter(([k, v]) => k && v).map(([k, v]) => `  ${k} = {${k === "url" || k === "doi" ? v : bibEscape(v!)}}`).join(",\n");
  return `@${kind}{${key},\n${body}\n}`;
}
