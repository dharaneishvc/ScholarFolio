import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { pool } from "@/server/db";
import { addPerson, canEditPerson, deleteImpact, deletePerson, getPerson, listPlaces, movePlace, savePerson } from "@/server/people";
import { adminPeople, listAccess, saveAccess } from "@/server/admin";
import { importCsv } from "@/server/csv";
import { canEditResearch, deleteResearch, duplicateResearch, getResearch, notMine, saveResearch } from "@/server/research";
import { search, stats, unlinkedCount } from "@/server/queries";
import type { User } from "@/lib/types";

const admin: User = { username: "admin@sample.edu", level: "admin" };

beforeEach(async () => {
  await pool().query("truncate audit_log, research, person, access restart identity cascade");
});

afterAll(async () => {
  await pool().end();
});

it("reuses a typed department name only within the selected school", async () => {
  await addPerson(admin, { name: "Meera Nair", school: "Computing", department: "AI" });
  await addPerson(admin, { name: "Fathima Rahman", school: "Engineering", department: "Ai" });
  const other = await addPerson(admin, { name: "Ravi Kumar", school: "engineering", department: "ai" });
  expect(await getPerson({ id: other.id })).toMatchObject({ school: "Engineering", department: "Ai" });
});

it("normalizes imported faculty and their affiliation like the profile forms", async () => {
  await addPerson(admin, { name: "Meera", school: "Computing", department: "AI" });
  const text = "username,name,type,school,department\nravi@sample.edu,Ravi,faculty,computing,ai\n";
  expect(await importCsv(admin, "people", text, true)).toMatchObject({ saved: true, added: 1 });
  expect(await getPerson({ username: "ravi@sample.edu" })).toMatchObject({ type: "Faculty", school: "Computing", department: "AI" });
});

it("paginates filtered admin profiles even when their names are identical", async () => {
  await pool().query(`insert into person (slug, name, type, department)
    select 'profile-' || n, 'Same name', 'Faculty', 'AI' from generate_series(1, 101) as n`);
  await addPerson(admin, { name: "Same name", school: "Computing", department: "AI" });
  const filter = { school: null, department: "AI" };
  const first = await adminPeople("Same", "Faculty", 1, filter);
  const second = await adminPeople("Same", "Faculty", 2, filter);
  expect(first.list).toHaveLength(100);
  expect(first.more).toBe(true);
  expect(second).toMatchObject({ list: [{ slug: "profile-101" }], more: false });
  expect(first.list.some((p) => p.id === second.list[0].id)).toBe(false);
});

it("grants member access when an admin assigns a profile its first email", async () => {
  const person = await addPerson(admin, { name: "Meera", school: "Computing" });
  await savePerson(admin, person.id, { username: "meera@sample.edu" });
  expect((await listAccess()).list).toMatchObject([{ username: "meera@sample.edu", level: "member", slug: person.slug }]);
});

it("gives member access only when an admin adds the person, and keeps a removed person a viewer", async () => {
  const member: User = { username: "ravi@sample.edu", level: "member" };
  await addPerson(admin, { name: "Asha", username: "asha@sample.edu", school: "Computing" });
  await addPerson(member, { name: "Kiran", username: "kiran@students.sample.edu", type: "Student", school: "Computing" });
  expect((await listAccess()).list.map((a) => [a.username, a.level])).toEqual([["asha@sample.edu", "member"]]);

  await saveAccess(admin, { username: "asha@sample.edu", level: "viewer" });
  const asha = await getPerson({ username: "asha@sample.edu" });
  await saveResearch(member, { classification: "Publication", type: "Journal Article", title: "Linked", year: 2024,
    people: [{ person_id: asha!.id, name: null, role: null }] });
  await deletePerson(admin, asha!.id);
  await addPerson(member, { name: "Asha", username: "asha@sample.edu", type: "Scholar", school: "Computing" });
  expect((await listAccess()).list).toEqual([]);
});

it("does not change someone already in the list from the form that adds a person", async () => {
  await saveAccess(admin, { username: "asha@sample.edu", level: "admin" });
  await expect(saveAccess(admin, { username: "Asha@sample.edu", level: "member", add: true })).rejects.toThrow(/already in the list/);
  expect((await listAccess("asha")).list).toMatchObject([{ level: "admin" }]);
});

it("keeps an admin when two profiles are marked former concurrently", async () => {
  const a = await addPerson(admin, { name: "Asha", username: "asha@sample.edu", school: "Computing" });
  const b = await addPerson(admin, { name: "Meera", username: "meera@sample.edu", school: "Computing" });
  for (const username of ["asha@sample.edu", "meera@sample.edu"]) await saveAccess(admin, { username, level: "admin" });
  const result = await Promise.allSettled([savePerson(admin, a.id, { former: true }), savePerson(admin, b.id, { former: true })]);
  expect(result.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  expect((await listAccess()).list.filter((a) => a.level === "admin")).toHaveLength(1);
});

it("deletes the page of the only admin without touching their access", async () => {
  const person = await addPerson(admin, { name: "Asha", username: "asha@sample.edu", school: "Computing" });
  await saveAccess(admin, { username: "asha@sample.edu", level: "admin" });
  await deletePerson(admin, person.id);
  expect((await listAccess("asha")).list).toMatchObject([{ username: "asha@sample.edu", level: "admin", slug: null }]);
});

it("deletes a person with items only they are on, and keeps shared items with their name as text", async () => {
  const asha = await addPerson(admin, { name: "Asha", username: "asha@sample.edu", school: "Computing" });
  const ravi = await addPerson(admin, { name: "Ravi", username: "ravi@sample.edu", school: "Computing" });
  const item = { classification: "Publication", type: "Journal Article", year: 2024 };
  const own = await saveResearch(admin, { ...item, title: "Own paper", people: [{ person_id: asha.id, name: null, role: null }, { person_id: null, name: "Outside Author", role: null }] });
  const shared = await saveResearch(admin, { ...item, title: "Shared paper", people: [{ person_id: asha.id, name: null, role: "Corresponding Author" }, { person_id: ravi.id, name: null, role: null }] });
  expect(await deleteImpact(asha.id)).toEqual({ only: 1, shared: 1 });
  expect(await deletePerson(admin, asha.id)).toEqual({ deleted: 1, unlinked: 1 });
  expect(await getResearch(own.slug)).toBeNull();
  expect((await getResearch(shared.slug))?.people).toMatchObject([
    { person_id: null, name: "Asha", role: "Corresponding Author" }, { person_id: ravi.id, name: "Ravi" }]);
  expect(await getPerson({ id: asha.id })).toBeFalsy();
  expect(await getPerson({ id: ravi.id })).toBeTruthy();
});

it("lists every school for renaming, also one where everyone has a department", async () => {
  const a = await addPerson(admin, { name: "Asha", school: "Engineering", department: "Civil" });
  const b = await addPerson(admin, { name: "Ravi", school: "Engineering", department: "Mechanical" });
  await addPerson(admin, { name: "Meera", school: "Computing" });
  await addPerson(admin, { name: "Lena", department: "Centre for Climate" });
  expect(await listPlaces()).toEqual([
    { school: "Computing", department: null, people: 1 },
    { school: "Engineering", department: null, people: 2 },
    { school: "Engineering", department: "Civil", people: 1 },
    { school: "Engineering", department: "Mechanical", people: 1 },
    { school: null, department: "Centre for Climate", people: 1 },
  ]);
  await movePlace(admin, "school", { school: "Engineering", department: null }, { school: "School of Engineering", department: null });
  for (const p of [a, b]) expect(await getPerson({ id: p.id })).toMatchObject({ school: "School of Engineering" });
});

it("removes access when a person is marked former, and gives member access when they return", async () => {
  await saveAccess(admin, { username: admin.username, level: "admin" });
  const p = await addPerson(admin, { name: "Asha", username: "asha@sample.edu", school: "Computing" });
  await saveAccess(admin, { username: "asha@sample.edu", level: "admin" });
  await savePerson(admin, p.id, { former: true });
  expect((await listAccess("asha")).list).toEqual([]);
  await savePerson(admin, p.id, { former: false });
  expect((await listAccess("asha")).list).toMatchObject([{ level: "member" }]);
});

it("deletes a person while one of their items is being saved, without a deadlock", async () => {
  const asha = await addPerson(admin, { name: "Asha", username: "asha@sample.edu", school: "Computing" });
  const ravi = await addPerson(admin, { name: "Ravi", username: "ravi@sample.edu", school: "Computing" });
  const item = await saveResearch(admin, { classification: "Publication", type: "Journal Article", title: "Shared", year: 2024,
    people: [{ person_id: asha.id, name: null, role: null }, { person_id: ravi.id, name: null, role: null }] });
  // Like saveResearch: the item is locked first, then its people are written again.
  const c = await pool().connect();
  try {
    await c.query("begin");
    await c.query("select 1 from research where id = $1 for update", [item.id]);
    const deleting = deletePerson(admin, asha.id);
    await new Promise((r) => setTimeout(r, 300));
    await c.query("delete from research_person where research_id = $1", [item.id]);
    await c.query("insert into research_person (research_id, position, person_id) values ($1, 1, $2), ($1, 2, $3)", [item.id, asha.id, ravi.id]);
    await c.query("commit");
    expect(await deleting).toEqual({ deleted: 0, unlinked: 1 });
  } finally {
    c.release();
  }
  expect((await getResearch(item.slug))?.people).toMatchObject([{ person_id: null, name: "Asha" }, { person_id: ravi.id }]);
});

it("joins an existing school when renaming to it in other capitals, and can still correct its own capitals", async () => {
  const a = await addPerson(admin, { name: "Asha", school: "Computing", department: "ai" });
  const b = await addPerson(admin, { name: "Meera", school: "Engineering" });
  await movePlace(admin, "school", { school: "Engineering", department: null }, { school: "computing", department: null });
  expect(await getPerson({ id: b.id })).toMatchObject({ school: "Computing" });
  await movePlace(admin, "place", { school: "Computing", department: "ai" }, { school: "Computing", department: "AI" });
  expect(await getPerson({ id: a.id })).toMatchObject({ school: "Computing", department: "AI" });
});

it("lets only an admin or someone on the item delete it, and logs it", async () => {
  const asha = await addPerson(admin, { name: "Asha", username: "asha@sample.edu", school: "Computing" });
  await addPerson(admin, { name: "Ravi", username: "ravi@sample.edu", school: "Computing" });
  const member = (username: string): User => ({ username, level: "member" });
  const item = await saveResearch(admin, { classification: "Publication", type: "Journal Article", title: "To delete", year: 2024,
    people: [{ person_id: asha.id, name: null, role: null }] });
  await expect(deleteResearch(member("ravi@sample.edu"), item.id)).rejects.toThrow(/Only an admin/);
  expect(await getResearch(item.slug)).toBeTruthy();
  await deleteResearch(member("asha@sample.edu"), item.id);
  expect(await getResearch(item.slug)).toBeNull();
  expect(await getPerson({ id: asha.id })).toBeTruthy();
  await expect(deleteResearch(admin, item.id)).rejects.toThrow(/already deleted/);
  const log = await pool().query("select before, after from audit_log where action = 'delete' and entity = 'research'");
  expect(log.rows).toMatchObject([{ before: { title: "To delete" }, after: null }]);
});

describe("who can change an item", () => {
  const member = (username: string): User => ({ username, level: "member" });
  const paper = { classification: "Publication", type: "Journal Article", year: 2024 };
  const on = (...ids: number[]) => ids.map((person_id) => ({ person_id, name: null, role: null }));

  it("is an admin or someone linked on it, not whoever added it", async () => {
    const asha = await addPerson(admin, { name: "Asha", username: "asha@sample.edu", school: "Computing" });
    const ravi = await addPerson(admin, { name: "Ravi", username: "ravi@sample.edu", school: "Computing" });
    const saved = await saveResearch(member("ravi@sample.edu"), { ...paper, title: "Added by Ravi", people: on(asha.id) });
    const item = (await getResearch(saved.slug))!;
    expect(item.added_by).toBe("ravi@sample.edu");
    expect(await canEditResearch(member("ravi@sample.edu"), item)).toBe(false);
    expect(await canEditResearch(member("asha@sample.edu"), item)).toBe(true);
    expect(await canEditResearch(admin, item)).toBe(true);
    await expect(saveResearch(member("ravi@sample.edu"), { ...paper, id: item.id, title: "Changed", people: on(asha.id, ravi.id) })).rejects.toThrow(/Only an admin or someone linked/);
    await expect(deleteResearch(member("ravi@sample.edu"), item.id)).rejects.toThrow(/Only an admin or someone linked/);
    expect(await getResearch(saved.slug)).toMatchObject({ title: "Added by Ravi" });
  });

  it("lets a linked member save without themselves, and then they can no longer change it", async () => {
    const asha = await addPerson(admin, { name: "Asha", username: "asha@sample.edu", school: "Computing" });
    const ravi = await addPerson(admin, { name: "Ravi", username: "ravi@sample.edu", school: "Computing" });
    const saved = await saveResearch(member("asha@sample.edu"), { ...paper, title: "Handed over", people: on(asha.id) });
    await saveResearch(member("asha@sample.edu"), { ...paper, id: saved.id, title: "Handed over", people: on(ravi.id) });
    const item = (await getResearch(saved.slug))!;
    expect(item.people).toMatchObject([{ person_id: ravi.id }]);
    expect(await canEditResearch(member("asha@sample.edu"), item)).toBe(false);
    expect(await canEditResearch(member("ravi@sample.edu"), item)).toBe(true);
  });

  it("refuses \"Not mine\" from the only person from the institute, and logs it otherwise", async () => {
    const asha = await addPerson(admin, { name: "Asha", username: "asha@sample.edu", school: "Computing" });
    const ravi = await addPerson(admin, { name: "Ravi", username: "ravi@sample.edu", school: "Computing" });
    const solo = await saveResearch(admin, { ...paper, title: "Solo", people: [...on(asha.id), { person_id: null, name: "Lena Fischer", role: null }] });
    await expect(notMine(member("asha@sample.edu"), solo.id)).rejects.toThrow(/only person from the institute/);
    expect((await getResearch(solo.slug))?.people).toMatchObject([{ person_id: asha.id }, { person_id: null }]);

    const shared = await saveResearch(admin, { ...paper, title: "Shared", people: [{ person_id: asha.id, name: "A. Menon", role: "Author" }, ...on(ravi.id)] });
    await notMine(member("asha@sample.edu"), shared.id);
    expect((await getResearch(shared.slug))?.people).toMatchObject([{ person_id: null, name: "A. Menon", role: "Author" }, { person_id: ravi.id }]);
    const log = await pool().query("select before, after from audit_log where action = 'not mine' and entity_id = $1", [String(shared.id)]);
    expect(log.rows).toMatchObject([{
      before: { person_id: asha.id, name: "A. Menon", role: "Author" },
      after: { person_id: null, name: "A. Menon", role: "Author" },
    }]);
    await expect(notMine(member("ravi@sample.edu"), shared.id)).rejects.toThrow(/only person from the institute/);
  });
});

describe("access levels", () => {
  it("grants and changes a level", async () => {
    await saveAccess(admin, { username: "New@sample.edu", level: "member", add: true });
    await saveAccess(admin, { username: "new@sample.edu", level: "admin" });
    expect((await listAccess("new@sample.edu")).list).toMatchObject([{ username: "new@sample.edu", level: "admin", signed_in: false }]);
  });

  it("deletes the row when set to viewer, and logs it", async () => {
    await saveAccess(admin, { username: "new@sample.edu", level: "member" });
    await saveAccess(admin, { username: "New@sample.edu", level: "viewer" });
    expect((await listAccess("new@sample.edu")).list).toEqual([]);
    const log = await pool().query("select username, before, after from audit_log where action = 'remove access'");
    expect(log.rows).toMatchObject([{ username: admin.username, before: { username: "new@sample.edu", level: "member" }, after: null }]);
    await expect(saveAccess(admin, { username: "new@sample.edu", level: "viewer" })).rejects.toThrow(/already a viewer/);
  });

  it("refuses viewer from the add form", async () => {
    await expect(saveAccess(admin, { username: "new@sample.edu", level: "viewer", add: true })).rejects.toThrow(/Choose member or admin/);
  });

  it("never lowers the last admin, themselves included", async () => {
    const boss: User = { username: "boss@sample.edu", level: "admin" };
    await saveAccess(admin, { username: boss.username, level: "admin" });
    await expect(saveAccess(boss, { username: boss.username, level: "member" })).rejects.toThrow(/last admin/);
    await expect(saveAccess(boss, { username: boss.username, level: "viewer" })).rejects.toThrow(/last admin/);
    await saveAccess(boss, { username: "second@sample.edu", level: "admin" });
    await saveAccess(boss, { username: boss.username, level: "viewer" });
    expect((await listAccess("sample.edu")).list).toMatchObject([{ username: "second@sample.edu", level: "admin" }]);
  });

  it("gives a viewer no edit rights", async () => {
    const viewer: User = { username: "asha@sample.edu", level: "viewer" };
    const p = await addPerson(admin, { name: "Asha", username: "asha@sample.edu", school: "Computing" });
    const item = await saveResearch(admin, { classification: "Publication", type: "Journal Article", title: "Paper", year: 2024, people: [{ person_id: p.id, name: null, role: null }] });
    await saveAccess(admin, { username: viewer.username, level: "viewer" });
    expect(canEditPerson(viewer, p)).toBe(false);
    expect(await canEditResearch(viewer, item)).toBe(false);
    await expect(savePerson(viewer, p.id, { bio: "Hello" })).rejects.toThrow(/only change your own page/);
    await expect(saveAccess(viewer, { username: viewer.username, level: "member" })).rejects.toThrow(/Only an admin/);
  });
});

describe("research persistence", () => {
  it("refuses a person id that cannot be a page", async () => {
    const p = await addPerson(admin, { name: "Asha", username: "asha@sample.edu", school: "Computing" });
    const item = { classification: "Publication", type: "Journal Article", title: "Paper", year: 2024 };
    await expect(saveResearch(admin, { ...item, people: [{ person_id: p.id, name: null, role: null }, { person_id: 1e12, name: null, role: null }] }))
      .rejects.toThrow(/Pick each person again/);
  });

  it("rolls back ambiguous CSV matches and requires the DOI for a unique DOI-bearing item", async () => {
    const p = await addPerson(admin, { name: "Asha", username: "asha@sample.edu", school: "Computing" });
    const publication = { classification: "Publication", type: "Journal Article", year: 2024, people: [{ person_id: p.id, name: null, role: null }] };
    const first = await saveResearch(admin, { ...publication, title: "Shared title", doi: "10.1234/first" });
    const header = "classification,type,title,year,people\n";
    const repeat = "Publication,Journal Article,Shared title,2024,asha@sample.edu\n";
    expect((await importCsv(admin, "research", header + repeat, false)).errors.join()).toMatch(/Supply the existing DOI/);
    const second = await saveResearch(admin, { ...publication, title: "Shared title" });
    const result = await importCsv(admin, "research", header + "Publication,Journal Article,New title,2024,asha@sample.edu\n" + repeat, true);
    expect(result.saved).toBe(false);
    expect(result.errors.join()).toMatch(/More than one item/);
    expect(await getResearch("new-title")).toBeNull();
    expect(await getResearch(first.slug)).toMatchObject({ doi: "10.1234/first" });
    expect(await getResearch(second.slug)).toMatchObject({ doi: null });
  });

  it("links authors in order, and detects stale edits", async () => {
    const person = await addPerson(admin, { username: "asha@sample.edu", name: "Asha Menon", type: "Faculty", school: "Computing", department: "AI" });
    const saved = await saveResearch(admin, {
      classification: "Publication", type: "Journal Article", title: "A shared paper", year: 2024,
      people: [{ person_id: person.id, name: null, role: "Corresponding Author" }],
    });
    const item = await getResearch(saved.slug);
    expect(item?.people).toMatchObject([{ name: "Asha Menon", role: "Corresponding Author", person_id: person.id }]);
    await saveResearch(admin, { id: item!.id, version: item!.version, classification: "Publication", type: item!.type, title: "Renamed paper", year: item!.year, people: [{ person_id: person.id, name: null, role: "Author" }] });
    await expect(saveResearch(admin, { id: item!.id, version: item!.version, classification: "Publication", type: item!.type, title: "Stale title", year: item!.year, people: [{ person_id: person.id, name: null, role: null }] }))
      .rejects.toThrow(/Someone else changed/);
  });

  it("clears publication-only fields when saved as a project", async () => {
    const person = await addPerson(admin, { username: "asha@sample.edu", name: "Asha Menon", school: "Computing" });
    const saved = await saveResearch(admin, {
      classification: "Project", type: "Sponsored", title: "Ongoing work", year: 2024, end_year: null,
      venue: "Ignored", doi: "10.1234/ignored", indexed_in: ["Scopus"], funded_by: "Institute",
      details: { grant_no: "GR-1", volume: "Ignored" }, people: [{ person_id: person.id, name: null, role: null }],
    });
    const item = await getResearch(saved.slug);
    expect(item).toMatchObject({ classification: "Project", venue: null, doi: null, indexed_in: [], funded_by: "Institute", details: { grant_no: "GR-1" } });
  });

  it("lists the closest title first, whether or not a paper has a DOI, and a typed DOI first of all", async () => {
    const person = await addPerson(admin, { username: "asha@sample.edu", name: "Asha Menon", school: "Computing" });
    const paper = { classification: "Publication", type: "Journal Article", year: 2024, people: [{ person_id: person.id, name: null, role: null }] };
    await saveResearch(admin, { ...paper, title: "Graph neural networks for traffic" });
    await saveResearch(admin, { ...paper, title: "Graph neural networks for traffic forecasting in cities", doi: "10.1234/gnn" });
    expect((await search("Graph neural networks for traffic forecasting in cities")).research.map((r) => r.title)).toEqual([
      "Graph neural networks for traffic forecasting in cities", "Graph neural networks for traffic"]);
    expect((await search("https://doi.org/10.1234/GNN")).research[0].title).toBe("Graph neural networks for traffic forecasting in cities");
  });

  it("warns about same-classification title duplicates but keeps the items distinct", async () => {
    const person = await addPerson(admin, { username: "asha@sample.edu", name: "Asha Menon", school: "Computing" });
    const author = { person_id: person.id, name: null, role: null };
    const first = await saveResearch(admin, { classification: "Publication", type: "Conference Paper", title: "Shared title", year: 2023, people: [author] });
    const second = await saveResearch(admin, { classification: "Publication", type: "Journal Article", title: "Shared-title!", year: 2024, people: [author] });
    expect(second.warnings).toHaveLength(1);
    expect(await duplicateResearch(first.id)).toMatchObject([{ slug: second.slug, title: "Shared-title!", year: 2024 }]);
  });

  it("counts research once per real group and keeps unlinked items in institute totals only", async () => {
    const a = await addPerson(admin, { username: "asha@sample.edu", name: "Asha", school: "Computing", department: "AI" });
    const b = await addPerson(admin, { name: "Meera", school: "Computing", department: "AI" });
    const c = await addPerson(admin, { name: "Ravi", department: "Independent Centre" });
    const author = (person_id: number) => ({ person_id, name: null, role: null });
    const publication = { classification: "Publication", type: "Journal Article", year: 2024 } as const;
    await saveResearch(admin, { ...publication, title: "Joint work", people: [author(a.id), author(b.id), author(c.id)] });
    const solo = await saveResearch(admin, { ...publication, title: "Unlinked work", people: [{ person_id: a.id, name: "A. Menon", role: "Author" }] });
    // The app no longer leaves an item with no one from the institute, but older data can have one.
    await pool().query("update research_person set person_id = null where research_id = $1", [solo.id]);

    expect(await stats(2024, 2024)).toMatchObject([
      { level: "Institute", school: null, department: null, total: 2 },
      { level: "School", school: "Computing", department: null, total: 1 },
      { level: "Department", school: "Computing", department: "AI", total: 1 },
      { level: "Department", school: null, department: "Independent Centre", total: 1 },
    ]);
    expect(await unlinkedCount(2024, 2024)).toBe(1);
    expect(await unlinkedCount(2025, 2025)).toBe(0);
  });
});
