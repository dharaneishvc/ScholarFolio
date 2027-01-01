// Starting lists for the dropdowns (LLD 3). Every value already in use is added to these,
// and a new one can be typed in. Nothing here is a table.

export const PUBLICATION_TYPES = [
  "Journal Article", "Conference Paper", "Conference Proceedings", "Book Chapter", "Book",
  "Patent", "Thesis", "Report", "Preprint", "Magazine Article",
];
export const PROJECT_TYPES = ["Sponsored", "Consultancy", "Internal"];
export const PUBLICATION_ROLES = ["Corresponding Author", "Co-Author", "Editor"];
export const PROJECT_ROLES = ["Principal Investigator", "Co-Investigator"];
export const PERSON_TYPES = ["Faculty", "Scholar", "Student"];
export const LINK_LABELS = ["LinkedIn", "Bio page", "Google Scholar", "ORCID", "Scopus"];
export const INFO_TITLES = ["Education", "Experience", "Awards", "Courses taught", "Memberships"];
export const INDEXES = ["Scopus", "Web of Science", "PubMed", "IEEE Xplore", "UGC CARE"];

export const CLASSIFICATIONS = ["Publication", "Project"] as const;

/** The levels, lowest first, for the account page. Viewer: anyone not on the access list, signed in or not. */
export const LEVELS = [
  { level: "viewer", label: "Viewer", can: "Anyone not on the access list, signed in or not. Can only read the public pages." },
  { level: "member", label: "Member", can: "Can edit their own page and add research, and edit research they are linked on." },
  { level: "admin", label: "Admin", can: "Can manage all pages and access." },
] as const;
