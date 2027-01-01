import type { Metadata } from "next";
import { Importer } from "@/components/importer";
import { Title } from "@/components/ui";
import { csvKinds } from "@/server/csv";
import { requireAdmin } from "@/server/session";
import { importAction } from "@/app/actions";

export const metadata: Metadata = { title: "Import / export" };

const downloads = [{ kind: "people", label: "People" }, { kind: "research", label: "Research" }];

export default async function ImportPage() {
  await requireAdmin();
  return (
    <>
      <Title sub="Load or download people, publications and projects as CSV.">Import / export</Title>
      <div className="space-y-6">
        <section className="card">
          <h2 className="mb-1 text-lg font-semibold">Import a CSV file</h2>
          <ul className="hint mb-4 list-disc pl-5">
            <li>Download the current data to see the expected columns.</li>
            <li>Check first. If any line has an error, nothing is saved.</li>
            <li>People are matched by college email. Import them before research, so their emails can be linked.</li>
            <li>A column left out of the file keeps what is already saved. An empty cell clears it, except what people fill in on their own page.</li>
            <li>Research rows match by DOI. Without a DOI, a row can update only one unambiguous item without a DOI, matched by classification, title and year.</li>
          </ul>
          <Importer action={importAction} columns={csvKinds} />
        </section>
        <section className="card">
          <h2 className="mb-1 text-lg font-semibold">Export</h2>
          <p className="hint mb-3">The same columns as the import. Edit in a spreadsheet and import again. Photos, bios and other information are not in the files, so they are not a backup.</p>
          <div className="flex flex-wrap gap-2">
            {downloads.map((d) => <a key={d.kind} className="btn" href={`/admin/export/${d.kind}`} download>{d.label}.csv</a>)}
          </div>
        </section>
      </div>
    </>
  );
}
