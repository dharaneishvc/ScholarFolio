import type { Metadata } from "next";
import Link from "next/link";
import { Empty, Title } from "@/components/ui";
import { search } from "@/server/queries";
import { one, yearsLabel } from "@/lib/rules";

export const metadata: Metadata = { title: "Search" };
export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const q = one((await searchParams).q).trim();
  const found = q ? await search(q) : { people: [], research: [] };
  return <>
    <Title sub={q ? `Results for “${q}”` : "Search faculty, scholars, publications and projects"}>Search</Title>
    <form action="/search" className="mb-6 flex gap-2"><input className="input" name="q" defaultValue={q} autoFocus placeholder="Name, research title, DOI or interest" /><button className="btn btn-primary">Search</button></form>
    {!q && <Empty>Enter a name, title, DOI or research interest.</Empty>}
    {q && <>
      <section className="mb-7"><h2 className="mb-3 text-lg font-semibold">People ({found.people.length})</h2>{!found.people.length ? <p className="text-sm text-muted">No people found.</p> : <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{found.people.map((p) => <li key={p.slug} className="card"><Link className="font-semibold" href={`/people/${p.slug}`}>{p.name}</Link><p className="mt-1 text-sm text-muted">{p.designation ?? p.type}{p.place ? ` · ${p.place}` : ""}{p.former ? " · Former" : ""}</p></li>)}</ul>}</section>
      <section><h2 className="mb-3 text-lg font-semibold">Publications and projects ({found.research.length})</h2>{!found.research.length ? <p className="text-sm text-muted">No matching research found.</p> : <ul className="divide-y divide-line rounded-xl border border-line bg-panel px-4">{found.research.map((r) => <li key={r.slug} className="py-3"><Link className="font-medium" href={`/research/${r.slug}`}>{r.title}</Link><p className="mt-1 text-sm text-muted">{r.classification} · {r.type} · {yearsLabel(r.year, r.end_year, r.classification)}</p></li>)}</ul>}</section>
    </>}
  </>;
}
