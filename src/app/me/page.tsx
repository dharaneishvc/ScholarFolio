import type { Metadata } from "next";
import Link from "next/link";
import { PersonForm } from "@/components/person-form";
import { Empty, Title } from "@/components/ui";
import { requireMember } from "@/server/session";
import { getPerson, personOptions } from "@/server/people";

export const metadata: Metadata = { title: "My page" };

export default async function MyPage({ searchParams }: PageProps<"/me">) {
  const user = await requireMember("/me");
  const [person, options, sp] = await Promise.all([getPerson({ username: user.username }), personOptions(), searchParams]);
  return <>
    {sp.denied && <p role="alert" className="alert alert-bad mb-4">That page is for admins only.</p>}
    <Title sub={person ? [person.name, person.designation ?? person.type].join(" · ") : undefined}
      actions={person ? <Link className="btn" href={`/people/${person.slug}`}>View my public page</Link> : undefined}>My page</Title>
    {person ? <PersonForm person={person} options={options} />
      : <Empty>{user.username} has no page here. An admin can add one under Manage site → People.</Empty>}
  </>;
}
