"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { editor, run, str, int, checked } from "@/server/act";
import { fail, messageOf } from "@/server/errors";
import { addPerson, deletePerson, findPeople, movePlace, savePerson, type NewPerson } from "@/server/people";
import { deleteResearch, notMine, saveResearch } from "@/server/research";
import { lookupDoi } from "@/server/crossref";
import { importCsv, type CsvKind } from "@/server/csv";
import { saveAccess } from "@/server/admin";
import { DETAIL_KEYS, type Info, type Link, type PersonRef, type Result, type User } from "@/lib/types";

type R = Promise<Result>;

// ---------- Questions a form asks while it is being filled in ----------

async function answer<T>(fn: (user: User) => Promise<T>): Promise<T | { error: string }> {
  const user = await editor();
  if ("error" in user) return user;
  try {
    return await fn(user);
  } catch (e) {
    return { error: messageOf(e) };
  }
}

export async function findPeopleAction(q: string) {
  return answer(() => findPeople(q));
}

export async function addResearchPersonAction(input: NewPerson) {
  return answer(async (user) => ({ match: await addPerson(user, input) }));
}

export async function lookupDoiAction(doi: string) {
  return answer(() => lookupDoi(doi));
}

// ---------- Research ----------

function json<T>(fd: FormData, key: string): T[] {
  let v: unknown;
  try {
    v = JSON.parse(str(fd, key) || "[]");
  } catch {
    v = null;
  }
  // Only a list of objects is read; anything else was not sent by the form.
  if (!Array.isArray(v) || v.some((x) => !x || typeof x !== "object")) fail(`The ${key} could not be read. Reload the page and try again.`);
  return v as T[];
}

export async function saveResearchAction(_: Result, fd: FormData): R {
  let target = "";
  const result = await run("member", async (user) => {
    const saved = await saveResearch(user, {
      id: int(fd, "id") || null, version: str(fd, "version") || null,
      classification: str(fd, "classification"), type: str(fd, "type"), title: str(fd, "title"), year: str(fd, "year"), end_year: str(fd, "end_year"),
      abstract: str(fd, "abstract"), url: str(fd, "url"), venue: str(fd, "venue"), doi: str(fd, "doi"), indexed_in: str(fd, "indexed_in"), funded_by: str(fd, "funded_by"),
      details: Object.fromEntries(DETAIL_KEYS.map((k) => [k, str(fd, k)])),
      people: json<PersonRef>(fd, "people"),
    });
    target = `/research/${saved.slug}`;
  });
  if (target) redirect(target);
  return result;
}

export async function deleteResearchAction(_: Result, fd: FormData): R {
  let target = "";
  const result = await run("member", async (user) => {
    const item = await deleteResearch(user, int(fd, "id"));
    target = item.classification === "Project" ? "/projects" : "/publications";
  });
  if (target) redirect(target);
  return result;
}

export async function notMineAction(_: Result, fd: FormData): R {
  return run("member", async (user) => { await notMine(user, int(fd, "id")); }, "Removed from your page.");
}

// ---------- People ----------

const profileFields = (fd: FormData) => ({
  version: str(fd, "version"), photo: str(fd, "photo"), qualification: str(fd, "qualification"), public_email: str(fd, "public_email"),
  bio: str(fd, "bio"), interests: str(fd, "interests"), links: json<Link>(fd, "links"), other_info: json<Info>(fd, "other_info"),
});
const adminFields = (fd: FormData) => ({
  username: str(fd, "username"), name: str(fd, "name"), type: str(fd, "type"),
  designation: str(fd, "designation"), school: str(fd, "school"), department: str(fd, "department"),
});

export async function savePersonAction(_: Result, fd: FormData): R {
  return run("member", async (user) => { await savePerson(user, int(fd, "id"), profileFields(fd)); }, "Profile saved.");
}

export async function saveAdminPersonAction(_: Result, fd: FormData): R {
  return run("admin", async (user) => {
    await savePerson(user, int(fd, "id"), { ...profileFields(fd), ...adminFields(fd), former: checked(fd, "former") });
  }, "Profile saved.");
}

export async function addPersonAction(_: Result, fd: FormData): R {
  let id = 0;
  const result = await run("admin", async (user) => { id = (await addPerson(user, adminFields(fd))).id; });
  if (id) redirect(`/admin/people/${id}`);
  return result;
}

export async function deletePersonAction(_: Result, fd: FormData): R {
  const result = await run("admin", async (user) => { await deletePerson(user, int(fd, "id")); });
  if (result.error) return result;
  redirect("/admin/people?deleted=1");
}

export async function movePlaceAction(_: Result, fd: FormData): R {
  return run("admin", (user) => movePlace(user, str(fd, "kind") === "school" ? "school" : "place",
    { school: str(fd, "from_school") || null, department: str(fd, "from_department") || null },
    { school: str(fd, "school"), department: str(fd, "department") }), "Updated for everyone in it.");
}

// ---------- Access and import ----------

export async function saveAccessAction(_: Result, fd: FormData): R {
  return run("admin", (user) => saveAccess(user, { username: str(fd, "username"), level: str(fd, "level"), add: str(fd, "add") === "yes" }));
}

/** Preview runs the import and rolls it back; commit saves it when there are no errors. */
export async function importAction(kind: CsvKind, text: string, commit: boolean) {
  return answer(async (user) => {
    if (text.length > 5_000_000) fail("The file is too big. Split it into files under 5 MB.");
    const report = await importCsv(user, kind, text, commit);
    if (report.saved) revalidatePath("/", "layout");
    return report;
  });
}
