import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, ListInput, Submit } from "@/components/form";
import { Empty, Pager, Title } from "@/components/ui";
import { adminPeople } from "@/server/admin";
import { listPlaces, usedTypes } from "@/server/people";
import { allPlaces } from "@/server/queries";
import { requireAdmin } from "@/server/session";
import { one, pageNo, readPlaceFilter } from "@/lib/rules";
import { PlaceFields } from "@/components/place-fields";
import { PlaceFilters } from "@/components/place-filters";
import { addPersonAction, movePlaceAction } from "@/app/actions";

export const metadata: Metadata = { title: "People" };

export default async function AdminPeoplePage({ searchParams }: PageProps<"/admin/people">) {
  await requireAdmin();
  const sp = await searchParams;
  const q = one(sp.q), type = one(sp.type), page = pageNo(sp.page), place = readPlaceFilter(sp);
  const [{ list, more }, places, existingPlaces, types] = await Promise.all([adminPeople(q, type, page, place), listPlaces(), allPlaces(), usedTypes()]);
  const href = (n: number) => `?${new URLSearchParams({
    q, type, school: place.school ?? "", department: place.department ?? "",
    ...(place.school === null ? { noSchool: "1" } : {}), page: String(n),
  })}`;
  return <>
    <Title sub="Add or edit profiles and manage schools, departments and centres.">People</Title>
    {sp.deleted && <p className="alert alert-ok mb-4">The profile was deleted.</p>}
    <section className="card mb-5" aria-labelledby="add-person">
      <h2 id="add-person" className="text-lg font-semibold">Add a person</h2>
      <p className="hint mb-3">Create a faculty, scholar or student profile. Faculty need at least a school, department or centre.</p>
      <ActionForm action={addPersonAction} className="grid gap-3 sm:grid-cols-2">
        <label><span className="label">Full name</span><input className="input" name="name" required maxLength={200} /></label>
        <label><span className="label">College email (optional)</span><input className="input" name="username" type="email" maxLength={200} /></label>
        <label><span className="label">Person type</span><ListInput id="person-types" name="type" values={types} defaultValue="Faculty" required /></label>
        <label><span className="label">Designation (optional)</span><input className="input" name="designation" maxLength={200} /></label>
        <PlaceFields places={existingPlaces} />
        <Submit className="btn btn-primary sm:col-span-2">Add person</Submit>
      </ActionForm>
    </section>
    <section className="card mb-5">
      <h2 className="text-lg font-semibold">Find and edit people</h2>
      <p className="hint mb-3">Select a name to edit that profile or change where the person belongs.</p>
      <form method="get" aria-label="Filter people" className="mb-4 grid gap-3 sm:grid-cols-2">
        <label><span className="label">Search people</span><input className="input" name="q" defaultValue={q} placeholder="Name, email, school, department or centre" /></label>
        <label><span className="label">Person type</span><select className="input" name="type" defaultValue={type}><option value="">All types</option>{types.map((x) => <option key={x}>{x}</option>)}</select></label>
        <PlaceFilters key={JSON.stringify(place)} places={existingPlaces} initial={place} />
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <button className="btn btn-primary">Apply filters</button>
          {(q || type || place.school !== undefined || place.department) && <Link className="btn" href="/admin/people">Clear filters</Link>}
        </div>
      </form>
      {!list.length ? <Empty>No people match.</Empty> : <div className="table-wrap"><table className="table"><thead><tr><th>Name</th><th>Type</th><th>School / department</th><th>Items</th><th>Status</th></tr></thead><tbody>{list.map((p) => <tr key={p.id}>
        <td><Link href={`/admin/people/${p.id}`} className="font-medium">{p.name}</Link><div className="text-xs text-muted">{p.username}</div></td><td>{p.type}</td><td>{[p.school, p.department].filter(Boolean).join(" · ")}</td><td>{p.items}</td><td>{p.former ? "Former" : p.username && !p.level ? "Viewer" : "Active"}</td>
      </tr>)}</tbody></table></div>}
      <Pager page={page} more={more} href={href} />
    </section>
    <section className="card">
      <h2 className="mb-2 text-lg font-semibold">Schools, departments and centres</h2>
      <p className="hint mb-4">Rename a school, or change the name or school of a department or centre. These changes apply to everyone in that group. To move just one person, edit their profile above.</p>
      {!places.length ? <Empty>No schools, departments or centres yet. They are added with a person.</Empty> : <div className="space-y-3">{places.map((p) => <ActionForm key={`${p.school}-${p.department}`} action={movePlaceAction} className="grid gap-2 rounded-lg border border-line p-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
        <input type="hidden" name="kind" value={p.department ? "place" : "school"} /><input type="hidden" name="from_school" value={p.school ?? ""} /><input type="hidden" name="from_department" value={p.department ?? ""} />
        <div className="self-center text-sm">{p.department ? <>{p.school ?? "No school"} · {p.department}</> : <b>{p.school}</b>} <span className="text-muted">({p.people})</span></div>
        <input className={p.department ? "input" : "input sm:col-span-2"} name="school" aria-label={p.department ? `School for ${p.department}` : `New name for ${p.school}`} placeholder="School" defaultValue={p.school ?? ""} maxLength={200} />
        {p.department && <input className="input" name="department" aria-label={`New name for ${p.department}`} placeholder="Department / centre" defaultValue={p.department} maxLength={200} />}
        <Submit className="btn btn-sm">{p.department ? "Update group" : "Rename school"}</Submit>
      </ActionForm>)}</div>}
    </section>
  </>;
}
