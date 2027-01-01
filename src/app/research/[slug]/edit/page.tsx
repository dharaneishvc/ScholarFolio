import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ResearchForm } from "@/components/research-form";
import { Crumbs, Title } from "@/components/ui";
import { canEditResearch, getResearch, researchOptions } from "@/server/research";
import { requireMember } from "@/server/session";
import { allPlaces } from "@/server/queries";
import { myMatch } from "@/server/people";

export const metadata: Metadata = { title: "Edit research" };

export default async function EditResearchPage({ params }: PageProps<"/research/[slug]/edit">) {
  const { slug } = await params;
  const user = await requireMember(`/research/${slug}/edit`);
  const item = await getResearch(slug);
  if (!item || !(await canEditResearch(user, item))) notFound();
  const [places, options, me] = await Promise.all([allPlaces(), researchOptions(), myMatch(user)]);
  return <><Crumbs items={[{ href: `/research/${slug}`, label: item.title }, { label: "Edit" }]} /><Title>Edit research</Title><ResearchForm initial={item} places={places} options={options} me={me} admin={user.level === "admin"} /></>;
}
