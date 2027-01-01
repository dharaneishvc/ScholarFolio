// Crossref's answer for a DOI, turned into our form fields (LLD 7.6). Pure, so it is tested without the network.

const TYPES: Record<string, string> = {
  "journal-article": "Journal Article",
  "proceedings-article": "Conference Paper",
  proceedings: "Conference Proceedings",
  "book-chapter": "Book Chapter",
  "book-section": "Book Chapter",
  "book-part": "Book Chapter",
  book: "Book",
  monograph: "Book",
  "edited-book": "Book",
  "reference-book": "Book",
  dissertation: "Thesis",
  report: "Report",
  "posted-content": "Preprint",
};

export function crossrefType(t: string | undefined) {
  return (t && TYPES[t]) || "";
}

type CrName = { given?: string; family?: string; name?: string };
type CrDate = { "date-parts"?: (number | null)[][] };
export type CrossrefWork = {
  DOI?: string;
  type?: string;
  title?: string[];
  "container-title"?: string[];
  author?: CrName[];
  editor?: CrName[];
  issued?: CrDate;
  "published-print"?: CrDate;
  "published-online"?: CrDate;
  publisher?: string;
  volume?: string;
  issue?: string;
  page?: string;
  ISSN?: string[];
  ISBN?: string[];
  abstract?: string;
  URL?: string;
};

export type Filled = {
  title: string;
  type: string;
  year: number | null;
  venue: string;
  abstract: string;
  details: { publisher: string; volume: string; issue: string; pages: string; issn: string; isbn: string };
  people: { name: string; role: string | null }[];
};

const clean = (s: string | undefined) => (s ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const nameOf = (n: CrName) => clean(n.name ?? [n.given, n.family].filter(Boolean).join(" "));
const yearOf = (...dates: (CrDate | undefined)[]) => {
  for (const d of dates) {
    const y = d?.["date-parts"]?.[0]?.[0];
    if (typeof y === "number" && y >= 1900 && y <= 2100) return y;
  }
  return null;
};

export function mapCrossref(w: CrossrefWork): Filled {
  const type = crossrefType(w.type);
  return {
    title: clean(w.title?.[0]),
    type,
    year: yearOf(w.issued, w["published-print"], w["published-online"]),
    // A whole book or proceedings has no container; its own title is the work.
    venue: type === "Book" || type === "Conference Proceedings" ? "" : clean(w["container-title"]?.[0]),
    abstract: clean(w.abstract?.replace(/<jats:title>[^<]*<\/jats:title>/g, "")),
    details: {
      publisher: clean(w.publisher),
      volume: clean(w.volume),
      issue: clean(w.issue),
      pages: clean(w.page),
      issn: w.ISSN?.[0] ?? "",
      isbn: w.ISBN?.[0] ?? "",
    },
    people: [
      ...(w.author ?? []).map((a) => ({ name: nameOf(a), role: null })),
      ...(w.editor ?? []).map((e) => ({ name: nameOf(e), role: "Editor" })),
    ].filter((p) => p.name),
  };
}
