import type { Metadata } from "next";
import { page } from "@/server/institute";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Crumbs, Md, Title } from "@/components/ui";
import { More } from "@/components/more";
import { ProfileTabs } from "@/components/profile-tabs";
import { getPerson, canEditPerson } from "@/server/people";
import { allPlaces, personTabs, worksWith } from "@/server/queries";
import { getUser } from "@/server/session";
import { placeIds, placeKey } from "@/lib/rules";
import { isEditor } from "@/lib/types";

const load = cache((slug: string) => getPerson({ slug }));

export async function generateMetadata({ params }: PageProps<"/people/[slug]">): Promise<Metadata> {
  const p = await load((await params).slug);
  return p ? page(p.name, [p.designation ?? p.type, p.department ?? p.school].filter(Boolean).join(", ")) : { title: "Person not found" };
}

export default async function PersonPage({ params }: PageProps<"/people/[slug]">) {
  const { slug } = await params;
  const [person, user] = await Promise.all([load(slug), getUser()]);
  if (!person) notFound();
  const [items, collaborators, places] = await Promise.all([personTabs(person.id), worksWith(person.id), allPlaces()]);
  const placeHref = person.school || person.department
    ? `/#${placeIds(places).get(placeKey({ school: person.school, department: person.department }))}`
    : "/";
  const placeLabel = person.department ?? person.school ?? "People";
  const edit = canEditPerson(user, person);
  return <>
    <Crumbs items={[{ href: placeHref, label: placeLabel }, { label: person.name }]} />
    <Title sub={[person.designation, person.department, person.school].filter(Boolean).join(" · ")} actions={edit ? <Link className="btn" href={user!.level === "admin" ? `/admin/people/${person.id}` : "/me"}>Edit profile</Link> : undefined}>
      {person.name} {person.former && <span className="badge align-middle">Former</span>}
    </Title>
    <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(16rem,1fr)]">
      <div className="space-y-5">
        {(person.bio || person.interests.length || person.other_info.length || person.links.length || person.qualification || person.public_email || person.photo_v) && <section className="card">
          <div className="flex flex-wrap gap-4">
            {person.photo_v && <Image src={`/people/${person.slug}/photo?v=${person.photo_v}`} alt={`${person.name}`} width={112} height={112} unoptimized className="size-28 rounded-full object-cover" />}
            <div className="min-w-0 flex-1">
              {person.qualification && <p className="text-sm text-muted">{person.qualification}</p>}
              {person.public_email && <p className="mt-1"><a href={`mailto:${person.public_email}`}>{person.public_email}</a></p>}
              {!!person.links.length && <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">{person.links.map((l) => <li key={`${l.label}-${l.url}`}><a href={l.url} rel="me noopener noreferrer" target="_blank">{l.label}</a></li>)}</ul>}
            </div>
          </div>
          {person.interests.length > 0 && <p className="mt-4"><b>Research interests:</b> {person.interests.join(" · ")}</p>}
          {person.bio && <div className="mt-4"><More><Md>{person.bio}</Md></More></div>}
          {!!person.other_info.length && <div className="mt-5 space-y-4">{person.other_info.map((o, i) => <section key={`${o.title}-${i}`}><h2 className="font-semibold">{o.title}</h2><More><Md>{o.text}</Md></More></section>)}</div>}
        </section>}
        <ProfileTabs items={items} canAdd={isEditor(user)} />
      </div>
      <aside className="space-y-5">
        <section className="card">
          <h2 className="mb-3 font-semibold">Works with</h2>
          {!collaborators.length ? <p className="text-sm text-muted">No linked collaborators yet.</p> : <ul className="space-y-2">{collaborators.map((c) => <li key={c.slug}><Link href={`/people/${c.slug}`}>{c.name}</Link><span className="ml-2 text-xs text-muted">{c.together}</span></li>)}</ul>}
        </section>
        <p><Link className="text-sm" href={placeHref}>Back to {placeLabel}</Link></p>
      </aside>
    </div>
  </>;
}
