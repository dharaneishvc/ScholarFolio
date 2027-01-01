import type { Metadata } from "next";
import { ResearchForm } from "@/components/research-form";
import { Crumbs, Title } from "@/components/ui";
import { requireMember } from "@/server/session";
import { allPlaces } from "@/server/queries";
import { myMatch } from "@/server/people";
import { researchOptions } from "@/server/research";

export const metadata: Metadata = { title: "Add publication or project" };
export default async function AddPage({ searchParams }: PageProps<"/add">) {
  const initialClass = (await searchParams).classification === "Project" ? "Project" : "Publication";
  const user = await requireMember(`/add?classification=${initialClass}`);
  const [places, options, me] = await Promise.all([allPlaces(), researchOptions(), myMatch(user)]);
  return <><Crumbs items={[{ href: "/", label: "People" }, { label: "Add research" }]} /><Title sub="Add a publication or project and link its institute authors.">Add research</Title><ResearchForm initialClass={initialClass} places={places} options={options} me={me} admin={user.level === "admin"} /></>;
}
