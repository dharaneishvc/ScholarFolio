import { fail, UserError } from "./errors";
import { findPeople } from "./people";
import { checkDoi } from "./research";
import { mapCrossref, type CrossrefWork, type Filled } from "@/lib/crossref";
import { normDoi } from "@/lib/rules";
import type { Match } from "@/lib/types";

type Lookup = Omit<Filled, "people"> & { doi: string; people: (Filled["people"][number] & { matches: Match[] })[] };

/**
 * Asks Crossref for a DOI and fills the form (LLD 7.6). Nothing is saved.
 * Each name comes with the people here who match it, so the right one is one click away.
 */
export async function lookupDoi(raw: string, fetcher: typeof fetch = fetch): Promise<Lookup> {
  const doi = normDoi(raw) ?? fail("That is not a DOI. A DOI starts with 10., such as 10.1109/abc.2024.123");
  await checkDoi(doi, null);
  const mail = process.env.CROSSREF_CONTACT_EMAIL;
  let work: CrossrefWork;
  try {
    const res = await fetcher(`https://api.crossref.org/works/${encodeURIComponent(doi)}${mail ? `?mailto=${encodeURIComponent(mail)}` : ""}`, {
      headers: { "User-Agent": `scholarfolio (${mail ? `mailto:${mail}` : "no contact"})` },
      signal: AbortSignal.timeout(8000),
    });
    if (res.status === 404) fail("Crossref does not know this DOI. Check it, or fill in the form by hand.");
    if (!res.ok) throw new Error(`Crossref ${res.status}`);
    work = ((await res.json()) as { message: CrossrefWork }).message;
  } catch (e) {
    if (e instanceof UserError) throw e;
    fail("Crossref did not answer in time. Fill in the form by hand, or try again later.");
  }
  const filled = mapCrossref(work);
  const people = await Promise.all(filled.people.slice(0, 200).map(async (p) => {
    const f = await findPeople(p.name);
    // A name search never links by itself; the member picks the right one (LLD 7.6).
    return { ...p, matches: f.matches };
  }));
  return { ...filled, doi, people: [...people, ...filled.people.slice(200).map((p) => ({ ...p, matches: [] }))] };
}
