import type { Metadata } from "next";
import { page } from "@/server/institute";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ActionButton } from "@/components/form";
import { CopyButton } from "@/components/copy-button";
import { Crumbs, Md, Title, fmtDate } from "@/components/ui";
import { ieee, apa, bibtex } from "@/lib/citations";
import { plainText, yearsLabel } from "@/lib/rules";
import { DETAIL_KEYS, DETAIL_LABELS, isEditor } from "@/lib/types";
import { canEditResearch, duplicateResearch, getResearch } from "@/server/research";
import type { ItemPerson } from "@/server/research";
import { getUser } from "@/server/session";
import { deleteResearchAction, notMineAction } from "@/app/actions";

const load = cache((slug: string) => getResearch(slug));

export async function generateMetadata({ params }: PageProps<"/research/[slug]">): Promise<Metadata> {
  const r = await load((await params).slug);
  if (!r) return { title: "Research not found" };
  const people = r.people.slice(0, 5).map((p) => p.name).join(", ");
  return page(r.title, plainText(r.abstract ?? "") || `${r.type}, ${yearsLabel(r.year, r.end_year, r.classification)}: ${people}`);
}

export default async function ResearchPage({ params }: PageProps<"/research/[slug]">) {
  const { slug } = await params;
  const item = await load(slug);
  if (!item) notFound();
  const user = await getUser();
  const canEdit = await canEditResearch(user, item);
  const duplicates = canEdit ? await duplicateResearch(item.id) : [];
  const citations = item.classification === "Publication" ? [["IEEE", ieee(item)], ["APA", apa(item)], ["BibTeX", bibtex(item)]] as const : [];
  const details = DETAIL_KEYS.filter((k) => item.details[k]);
  return <>
    <Crumbs items={[{ href: item.classification === "Project" ? "/projects" : "/publications", label: item.classification === "Project" ? "Projects" : "Publications" }, { label: item.title }]} />
    <Title sub={`${item.type} · ${yearsLabel(item.year, item.end_year, item.classification)}`} actions={canEdit ? <>
      <Link className="btn" href={`/research/${slug}/edit`}>Edit</Link>
      <ActionButton action={deleteResearchAction} values={{ id: item.id }} className="btn btn-danger" confirm="Delete this research item and its links?">Delete</ActionButton>
    </> : undefined}>{item.title}</Title>
    {!!duplicates.length && <aside className="alert alert-warn mb-5">
      <p className="font-medium">Other {item.classification.toLowerCase()}s with the same title:</p>
      <ul className="mt-1 list-disc pl-5">{duplicates.map((d) => <li key={d.slug}><Link href={`/research/${d.slug}`}>{d.title}</Link> ({d.year})</li>)}</ul>
      <p className="mt-1 text-xs">These may be different versions. Check before deleting either item.</p>
    </aside>}
    {(item.venue || item.funded_by || item.doi || item.url || details.length > 0 || item.indexed_in.length > 0) && <section className="card mb-5">
      <dl className="grid gap-3 sm:grid-cols-2">
        {item.venue && <Detail label="Venue" value={item.venue} />}
        {item.funded_by && <Detail label="Funded by" value={item.funded_by} />}
        {item.doi && <Detail label="DOI" value={item.doi} href={`https://doi.org/${item.doi}`} />}
        {item.url && <Detail label="Link" value={item.url} href={item.url} />}
        {item.indexed_in.length > 0 && <Detail label="Indexed in" value={item.indexed_in.join(", ")} />}
        {details.map((k) => <Detail key={k} label={DETAIL_LABELS[k]} value={item.details[k]!} />)}
      </dl>
    </section>}
    <section className="card mb-5">
      <h2 className="mb-3 text-lg font-semibold">People ({item.people.length})</h2>
      <ol className="space-y-2">{item.people.slice(0, 10).map((p, i) => <Person key={i} person={p} />)}</ol>
      {item.people.length > 10 && <details className="mt-3"><summary className="cursor-pointer text-sm text-brand">Show all {item.people.length} people</summary><ol start={11} className="mt-2 space-y-2">{item.people.slice(10).map((p, i) => <Person key={i + 10} person={p} />)}</ol></details>}
      {isEditor(user) && item.people.some((p) => p.username === user.username) && item.people.filter((p) => p.person_id).length > 1 && <ActionButton action={notMineAction} values={{ id: item.id }} className="btn btn-sm mt-4" confirm="Remove your institute profile link? Your name will remain on this item.">Not mine</ActionButton>}
    </section>
    {item.abstract && <section className="card mb-5"><h2 className="mb-2 text-lg font-semibold">{item.classification === "Project" ? "Summary" : "Abstract"}</h2><Md>{item.abstract}</Md></section>}
    {citations.length > 0 && <section className="card mb-5">
      <h2 className="mb-3 text-lg font-semibold">Citations</h2>
      <div className="space-y-4">{citations.map(([label, value]) => <div key={label}><div className="mb-1 flex items-center justify-between"><h3 className="font-medium">{label}</h3><CopyButton text={value} /></div><pre className="rounded-lg bg-soft p-3 text-sm wrap-anywhere whitespace-pre-wrap">{value}</pre></div>)}</div>
    </section>}
    <p className="text-xs text-muted">Added {fmtDate(item.added_at)}</p>
  </>;
}

function Detail({ label, value, href }: { label: string; value: string; href?: string }) {
  return <div><dt className="text-xs font-medium text-muted uppercase">{label}</dt><dd className="mt-1 break-words">{href ? <a href={href} target="_blank" rel="noopener noreferrer">{value}</a> : value}</dd></div>;
}

function Person({ person }: { person: ItemPerson }) {
  return <li className="flex flex-wrap justify-between gap-x-3">
    <span>{person.slug ? <Link href={`/people/${person.slug}`}>{person.name}</Link> : person.name}{person.former && <span className="badge ml-2">Former</span>}</span>
    {person.role && <span className="text-sm text-muted">{person.role}</span>}
  </li>;
}
