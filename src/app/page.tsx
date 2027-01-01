import type { Metadata } from "next";
import Link from "next/link";
import { mainPage } from "@/server/queries";
import { Title, Empty } from "@/components/ui";
import { PlaceFilters } from "@/components/place-filters";
import { readPlaceFilter } from "@/lib/rules";

export const metadata: Metadata = { title: "Faculty and research" };

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const filter = readPlaceFilter(await searchParams);
  const filtered = filter.school !== undefined || !!filter.department;
  const { schools, places, totals } = await mainPage(filter);
  return <>
    <Title sub={filtered ? `${totals.people} matching faculty` : `${totals.people} faculty · ${totals.publications} publications · ${totals.projects} projects`}>Faculty directory</Title>
    <form method="get" aria-label="Filter faculty" className="card mb-5 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <PlaceFilters key={JSON.stringify(filter)} places={places} initial={filter} />
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <button className="btn btn-primary">Apply filters</button>
        {filtered && <Link className="btn" href="/">Clear filters</Link>}
      </div>
    </form>
    {schools.some((s) => s.school) && <nav className="mb-6 flex flex-wrap gap-2" aria-label="Jump to school">
      {schools.filter((s) => s.school && s.id).map((s) => <a className="chip" key={s.id} href={`#${s.id}`}>{s.school}</a>)}
    </nav>}
    {!schools.length ? <Empty>{filtered ? "No faculty match these filters." : "No faculty profiles yet."}</Empty> : <div className="space-y-8">
      {schools.map((s, i) => <section key={`${s.school ?? "none"}-${i}`} id={s.id ?? undefined} className="scroll-mt-24">
        <h2 className="mb-4 border-b border-line pb-2 text-xl font-semibold">{s.school ?? "Other / no school"}</h2>
        <div className="space-y-5">
          {s.groups.map((g) => <section key={g.id} id={g.department || !s.id ? g.id : undefined} className="scroll-mt-24">
            {g.department && <h3 className="mb-2 font-medium text-muted">{g.department}</h3>}
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {g.people.map((p) => <li key={p.slug} className="card">
                <Link href={`/people/${p.slug}`} className="font-semibold">{p.name}</Link>
                {p.designation && <p className="mt-1 text-sm text-muted">{p.designation}</p>}
                <p className="mt-3 text-xs text-muted">{p.publications} publications · {p.projects} projects</p>
              </li>)}
            </ul>
          </section>)}
        </div>
      </section>)}
    </div>}
  </>;
}
