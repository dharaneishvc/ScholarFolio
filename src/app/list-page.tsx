import Link from "next/link";
import { Empty, Pager, Title } from "@/components/ui";
import { PlaceFilters } from "@/components/place-filters";
import { allPlaces, listResearch } from "@/server/queries";
import { one, pageNo, readPlaceFilter, yearsLabel } from "@/lib/rules";
import type { Classification } from "@/lib/types";

export async function ResearchListPage({ classification, searchParams }: {
  classification: Classification; searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const yearText = one(sp.year);
  const year = /^\d{4}$/.test(yearText) ? Number(yearText) : null;
  const type = one(sp.type);
  const place = readPlaceFilter(sp);
  const page = pageNo(sp.page);
  const [data, places] = await Promise.all([
    listResearch(classification, { year, type, ...place, page }),
    allPlaces(),
  ]);
  const base = classification === "Project" ? "/projects" : "/publications";
  const href = (n: number) => `${base}?${new URLSearchParams({
    year: yearText, type, school: place.school ?? "", department: place.department ?? "",
    ...(place.school === null ? { noSchool: "1" } : {}), page: String(n),
  })}`;
  return <>
    <Title sub={`${data.total} ${classification.toLowerCase()}${data.total === 1 ? "" : "s"}`}>{classification === "Project" ? "Projects" : "Publications"}</Title>
    <form method="get" aria-label={`Filter ${classification === "Project" ? "projects" : "publications"}`} className="card mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <label><span className="label">Year</span><select name="year" className="input" defaultValue={yearText}><option value="">All years</option>{data.years.map((y) => <option key={y}>{y}</option>)}</select></label>
      <label><span className="label">Type</span><select name="type" className="input" defaultValue={type}><option value="">All types</option>{data.types.map((t) => <option key={t}>{t}</option>)}</select></label>
      <PlaceFilters key={JSON.stringify(place)} places={places} initial={place} />
      <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4">
        <button className="btn btn-primary">Apply filters</button>
        {(year || type || place.school !== undefined || place.department) && <Link className="btn" href={base}>Clear filters</Link>}
      </div>
    </form>
    {!data.list.length ? <Empty>No matching {classification.toLowerCase()}s.</Empty> : <ul className="divide-y divide-line rounded-xl border border-line bg-panel px-4">
      {data.list.map((r) => <li key={r.slug} className="py-4">
        <Link href={`/research/${r.slug}`} className="font-semibold">{r.title}</Link>
        <p className="mt-1 text-sm text-muted">{r.type} · {yearsLabel(r.year, r.end_year, r.classification)}{r.venue ? ` · ${r.venue}` : ""}{r.funded_by ? ` · ${r.funded_by}` : ""}</p>
        <p className="mt-1 text-sm">{r.people.slice(0, 8).map((p, i) => <span key={`${p.name}-${i}`}>{i ? ", " : ""}{p.slug ? <Link href={`/people/${p.slug}`}>{p.name}</Link> : p.name}</span>)}{r.people_count > r.people.length && <span className="text-muted"> and {r.people_count - r.people.length} more</span>}</p>
      </li>)}
    </ul>}
    <Pager page={page} more={data.more} href={href} />
  </>;
}
