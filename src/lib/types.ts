/** viewer: signed in but not in `access`. Reads only, like someone signed out. */
export type User = { username: string; level: "viewer" | "member" | "admin" };

/** Someone who may edit: a member or an admin. */
export function isEditor(user: User | null): user is User {
  return !!user && user.level !== "viewer";
}

/** What every save returns to the form. */
export type Result = { ok?: string; error?: string; warnings?: string[] };

export type Classification = "Publication" | "Project";

/** One row in the people box, and in research_person. */
export type PersonRef = { person_id: number | null; name: string | null; role: string | null };

/** A person as the people box shows them. */
export type Match = { id: number; name: string; username: string | null; slug: string; place: string | null; former: boolean };

/** The smaller optional fields of an item, kept in research.details. */
export const DETAIL_LABELS = {
  publisher: "Publisher", volume: "Volume", issue: "Issue", pages: "Pages",
  issn: "ISSN", isbn: "ISBN", patent_no: "Patent number", grant_no: "Grant number",
};
type DetailKey = keyof typeof DETAIL_LABELS;
export type Details = Partial<Record<DetailKey, string>>;
export const DETAIL_KEYS = Object.keys(DETAIL_LABELS) as DetailKey[];
/** Details that only make sense on a project. Everything else only on a publication. */
export const PROJECT_DETAILS: readonly string[] = ["grant_no"];

export type ResearchInput = {
  id?: number | null;
  version?: string | null;
  classification: string;
  type: string;
  title: string;
  year: number | string;
  end_year?: number | string | null;
  abstract?: string | null;
  url?: string | null;
  venue?: string | null;
  doi?: string | null;
  indexed_in?: string[] | string | null;
  funded_by?: string | null;
  details?: Details | null;
  people: PersonRef[];
};

export type Link = { label: string; url: string };
export type Info = { title: string; text: string };
