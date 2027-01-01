import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Submit } from "@/components/form";
import { Empty, Pager, Title } from "@/components/ui";
import { listAccess } from "@/server/admin";
import { requireAdmin } from "@/server/session";
import { one, pageNo } from "@/lib/rules";
import { saveAccessAction } from "@/app/actions";

export const metadata: Metadata = { title: "Access" };

export default async function AccessPage({ searchParams }: PageProps<"/admin/access">) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const q = one(sp.q), page = pageNo(sp.page);
  const { list, more } = await listAccess(q, page);
  return (
    <>
      <Title sub="Who can edit. People sign in with their college account.">Access</Title>
      <div className="space-y-6">
        <section className="card">
          <h2 className="mb-3 text-lg font-semibold">Add a person</h2>
          <ActionForm action={saveAccessAction} resetOnOk className="grid gap-2 sm:grid-cols-[1fr_10rem_auto]">
            <input type="hidden" name="add" value="yes" />
            <input name="username" type="email" className="input" required maxLength={200} placeholder="name@college.edu" aria-label="Email" autoComplete="off" />
            <select name="level" className="input" defaultValue="member" aria-label="Level">
              <option value="member">Member</option><option value="admin">Admin</option>
            </select>
            <Submit>Add</Submit>
          </ActionForm>
          <p className="hint mt-2">Members can edit their own page and add research, and edit research they are linked on. Admins can manage all pages and access.</p>
        </section>

        <section className="card">
          <h2 className="mb-3 text-lg font-semibold">People</h2>
          <p className="hint mb-3">Anyone not listed here is a viewer, signed in or not, and can only read. Set someone to Viewer to take their access away.</p>
          <form className="mb-3 flex gap-2">
            <input name="q" type="search" className="input" defaultValue={q} placeholder="Name or email" aria-label="Search access" />
            <button className="btn">Search</button>
          </form>
          {!list.length && <Empty>No one matches.</Empty>}
          <ul className="divide-y divide-line">
            {list.map((a) => (
              <li key={a.username} className="flex flex-wrap items-center gap-2 py-3">
                <ActionForm action={saveAccessAction} className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                  <input type="hidden" name="username" value={a.username} />
                  <span className="min-w-48 flex-1 break-words">
                    {a.slug && <><Link href={`/people/${a.slug}`}>{a.name}</Link> · </>}{a.username}
                    {a.username === me.username && <span className="badge ml-1">You</span>}
                    {!a.signed_in && <span className="ml-1 text-xs text-muted">(not signed in yet)</span>}
                  </span>
                  <select name="level" className="input w-36" defaultValue={a.level} aria-label={`Level of ${a.username}`}>
                    <option value="viewer">Viewer (remove)</option><option value="member">Member</option><option value="admin">Admin</option>
                  </select>
                  <Submit className="btn btn-sm">Save</Submit>
                </ActionForm>
              </li>
            ))}
          </ul>
          <Pager page={page} more={more} href={(n) => `?${new URLSearchParams({ q, page: String(n) })}`} />
        </section>
      </div>
    </>
  );
}
