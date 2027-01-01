import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadSample } from "../../db/sample.ts";
import { exportCsv, importCsv } from "@/server/csv";
import { pool } from "@/server/db";
import { addPerson, getPerson, savePerson } from "@/server/people";
import { getResearch, saveResearch } from "@/server/research";
import type { User } from "@/lib/types";

const admin: User = { username: "admin@sample.edu", level: "admin" };

beforeAll(async () => {
  const c = await pool().connect();
  try { await loadSample(c); } finally { c.release(); }
});

afterAll(async () => {
  await pool().end();
});

describe("CSV", () => {
  it("imports its own exports with no changes, also for someone without an email", async () => {
    const guest = await addPerson(admin, { name: "Dr. Leela Varma", department: "Centre for Sustainable Futures" });
    const { slug } = await saveResearch(admin, {
      classification: "Publication", type: "Report", title: "Field notes", year: 2024,
      people: [{ person_id: guest.id, name: "L. Varma", role: "Editor" }, { person_id: null, name: "Lena Fischer", role: null }],
    });
    for (const kind of ["people", "research"] as const) {
      const report = await importCsv(admin, kind, await exportCsv(kind), true);
      expect(report.errors, kind).toEqual([]);
      expect(report, kind).toMatchObject({ saved: true, added: 0, changed: 0 });
    }
    expect((await getResearch(slug))!.people).toMatchObject([{ person_id: guest.id, printed: "L. Varma", role: "Editor" }, { person_id: null, name: "Lena Fischer" }]);
  });

  it("keeps what is saved for a column that is not in the file, and clears it for an empty cell", async () => {
    const before = (await getPerson({ username: "karthik.s@students.sample.edu" }))!;
    expect(await importCsv(admin, "people", "username,name,qualification\nkarthik.s@students.sample.edu,Karthik S,M.Tech.\n", true)).toMatchObject({ saved: true, changed: 1 });
    expect(await getPerson({ id: before.id })).toMatchObject({ type: "Scholar", designation: before.designation, school: before.school, department: before.department, qualification: "M.Tech." });
    await importCsv(admin, "people", "username,name,designation\nkarthik.s@students.sample.edu,Karthik S,\n", true);
    expect(await getPerson({ id: before.id })).toMatchObject({ designation: null, qualification: "M.Tech." });

    const slug = "small-language-models-for-clinical-notes-in-low-resource-languages";
    const item = (await getResearch(slug))!;
    const row = `Publication,Journal Article,A corrected title,2025,${item.people.map((p) => p.username ?? p.name).join("; ")},${item.doi}`;
    expect(await importCsv(admin, "research", `classification,type,title,year,people,doi\n${row}\n`, true)).toMatchObject({ saved: true, changed: 1 });
    expect(await getResearch(slug)).toMatchObject({ title: "A corrected title", venue: item.venue, abstract: item.abstract, indexed_in: item.indexed_in, details: item.details });
    await importCsv(admin, "research", `classification,type,title,year,people,doi,venue\n${row},\n`, true);
    expect(await getResearch(slug)).toMatchObject({ venue: null, abstract: item.abstract });
  });

  it("refuses text longer than the forms allow, also for someone already here, so they can still save their page", async () => {
    const r = await importCsv(admin, "people", [
      "username,name,qualification,interests",
      `asha.menon@sample.edu,${"n".repeat(201)},,`,
      `ravi.kumar@sample.edu,Dr. Ravi Kumar,${"q".repeat(201)},`,
      `deepa.thomas@sample.edu,Dr. Deepa Thomas,,${"i".repeat(101)}`,
    ].join("\n"), false);
    expect(r.errors).toEqual([
      expect.stringMatching(/^Line 2: The name is too long/), expect.stringMatching(/^Line 3: The qualification is too long/), expect.stringMatching(/^Line 4: Too many interests, or one is too long/),
    ]);
  });

  it("refuses a row that names no one it can find", async () => {
    const r = await importCsv(admin, "people", "username,name,school\n,Dr. Leela Varma,Another School\n", false);
    expect(r.errors.join()).toMatch(/username is empty/);
  });
});

describe("a person's page", () => {
  it("reuses names others typed, and drops entries left empty", async () => {
    const [asha, ravi] = [(await getPerson({ username: "asha.menon@sample.edu" }))!, (await getPerson({ username: "ravi.kumar@sample.edu" }))!];
    await savePerson(admin, asha.id, { links: [{ label: "GitHub", url: "github.com/asha" }], other_info: [{ title: "Patents held", text: "Two" }] });
    const saved = await savePerson(admin, ravi.id, {
      links: [{ label: "github", url: "github.com/ravi" }, { label: "ORCID", url: " " }],
      other_info: [{ title: "patents HELD", text: "One" }, { title: "Awards", text: "" }],
    });
    expect(saved).toMatchObject({ links: [{ label: "GitHub", url: "https://github.com/ravi" }], other_info: [{ title: "Patents held", text: "One" }] });
  });

  it("refuses a save from a form opened before someone else's change", async () => {
    const opened = (await getPerson({ username: "asha.menon@sample.edu" }))!;
    await savePerson({ username: opened.username!, level: "member" }, opened.id, { bio: "New bio", version: opened.version });
    await expect(savePerson(admin, opened.id, { bio: opened.bio, designation: "Dean", version: opened.version })).rejects.toThrow(/Someone else changed/);
    expect(await getPerson({ id: opened.id })).toMatchObject({ bio: "New bio", designation: opened.designation });
  });
});
