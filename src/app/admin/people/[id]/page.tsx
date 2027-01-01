import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/form";
import { PersonForm } from "@/components/person-form";
import { Crumbs, Title } from "@/components/ui";
import { deleteImpact, getPerson, personOptions } from "@/server/people";
import { allPlaces } from "@/server/queries";
import { requireAdmin } from "@/server/session";
import { idFrom } from "@/lib/rules";
import { deletePersonAction } from "@/app/actions";

export const metadata: Metadata = { title: "Edit person" };

export default async function AdminPersonPage({ params }: PageProps<"/admin/people/[id]">) {
  await requireAdmin();
  const id = idFrom((await params).id);
  const [person, places, options, impact] = await Promise.all([getPerson({ id }), allPlaces(), personOptions(), deleteImpact(id)]);
  if (!person) notFound();
  const items = (n: number) => `${n} publication${n === 1 ? " or project" : "s or projects"}`;
  const confirm = [
    `Delete ${person.name}'s page? This cannot be undone.`,
    impact.only ? `${items(impact.only)} with no one else from the institute will be deleted too.` : "",
    impact.shared ? `On ${items(impact.shared)} shared with others, the name stays as plain text.` : "",
    "To keep everything, mark them as former instead.",
  ].filter(Boolean).join("\n\n");
  return <>
    <Crumbs items={[{ href: "/admin/people", label: "People" }, { label: person.name }]} />
    <Title actions={<ActionButton action={deletePersonAction} values={{ id: person.id }} className="btn btn-danger" confirm={confirm}>Delete page</ActionButton>}>Edit person</Title>
    <PersonForm person={person} options={options} places={places} />
  </>;
}
