import type { Metadata } from "next";
import Link from "next/link";
import { Title } from "@/components/ui";
import { LEVELS } from "@/lib/lists";
import { adminEmails, myProfile, requireSignedIn } from "@/server/session";

export const metadata: Metadata = { title: "Your access" };

export default async function AccountPage({ searchParams }: PageProps<"/account">) {
  const user = await requireSignedIn("/account");
  const [profile, admins, sp] = await Promise.all([myProfile(user.username), adminEmails(), searchParams]);
  return <>
    {sp.denied && <p role="alert" className="alert alert-bad mb-4">Your level cannot open that page.</p>}
    <Title sub={user.username}>{profile?.name ?? "Your access"}</Title>
    <div className="space-y-5">
      <section className="card">
        <p>{profile ? <Link href={`/people/${profile.slug}`}>Your profile page</Link> : "No profile page is linked to this email."}</p>
      </section>
      <section className="card">
        <h2 className="mb-3 text-lg font-semibold">Levels</h2>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Level</th><th>What they can do</th></tr></thead>
            <tbody>
              {LEVELS.map((l) => (
                <tr key={l.level} className={l.level === user.level ? "bg-brand-soft font-medium" : undefined} aria-current={l.level === user.level ? "true" : undefined}>
                  <td>{l.label}{l.level === user.level && <span className="badge ml-2">You</span>}</td><td>{l.can}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="card">
        {user.level === "admin" ? (
          <p>You are an admin. <Link href="/admin/access">Manage access</Link></p>
        ) : (
          <>
            <p>Need to do more? Ask an admin to raise your level.</p>
            <ul className="mt-2 list-disc pl-5">{admins.map((a) => <li key={a}><a href={`mailto:${a}`}>{a}</a></li>)}</ul>
          </>
        )}
      </section>
    </div>
  </>;
}
