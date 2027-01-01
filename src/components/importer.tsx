"use client";

import { useState, useTransition } from "react";
import type { CsvKind, ImportReport } from "@/server/csv";

type Act = (kind: CsvKind, text: string, commit: boolean) => Promise<ImportReport | { error: string }>;

const kinds: { kind: CsvKind; label: string }[] = [
  { kind: "people", label: "People" },
  { kind: "research", label: "Publications and projects" },
];

/** Excel's plain "CSV" is not UTF-8. Read as UTF-8, its curly quotes, dashes and accents would be saved broken. */
async function readText(file: File) {
  const bytes = await file.arrayBuffer();
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/** Pick a file, check it (nothing is saved), then save. A file with any error saves nothing. */
export function Importer({ action, columns }: { action: Act; columns: Record<CsvKind, readonly string[]> }) {
  const [kind, setKind] = useState<CsvKind>("research");
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [report, setReport] = useState<ImportReport | { error: string } | null>(null);
  const [checked, setChecked] = useState(false);
  const [pending, start] = useTransition();

  const go = (commit: boolean) => start(async () => {
    const r = await action(kind, text, commit).catch(() => ({ error: "No answer from the server. Check your connection and try again." }));
    setReport(r);
    setChecked(!commit && !("error" in r) && r.errors.length === 0);
    if (commit && !("error" in r) && r.saved) { setText(""); setName(""); }
  });

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="label">The file contains</span>
          <select className="input" value={kind} onChange={(e) => { setKind(e.target.value as CsvKind); setReport(null); setChecked(false); }}>
            {kinds.map((k) => <option key={k.kind} value={k.kind}>{k.label}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="label">CSV file</span>
          <input
            className="input" type="file" accept=".csv,text/csv"
            onClick={(e) => { e.currentTarget.value = ""; }} // so the same file can be picked again after fixing it
            onChange={async (e) => {
              const f = e.target.files?.[0];
              setReport(null); setChecked(false);
              if (!f) { setText(""); setName(""); return; }
              if (f.size > 5_000_000) { setReport({ error: "The file is too big. Split it into files under 5 MB." }); setText(""); return; }
              setName(f.name);
              setText(await readText(f));
            }}
          />
        </label>
      </div>
      <p className="hint">Columns: <code>{columns[kind].join(", ")}</code>. Download the current data below to see the format.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn" disabled={!text || pending} onClick={() => go(false)}>{pending && !checked ? "Checking…" : "Check"}</button>
        <button type="button" className="btn btn-primary" disabled={!checked || pending} onClick={() => go(true)}
          title={checked ? undefined : "Check the file first"}>{pending && checked ? "Saving…" : "Save"}</button>
        {name && <span className="self-center text-sm text-muted">{name}</span>}
      </div>
      {report && ("error" in report ? <p role="alert" className="alert alert-bad">{report.error}</p> : <Report r={report} />)}
    </div>
  );
}

function Report({ r }: { r: ImportReport }) {
  return (
    <div role="status" className="space-y-2">
      <p className={r.errors.length ? "alert alert-bad" : "alert alert-ok"}>
        {r.saved ? "Saved. " : r.errors.length ? "Nothing was saved. Fix these lines and check again. " : "Checked, nothing saved yet. "}
        {r.added} new, {r.changed} changed, {r.unchanged} unchanged.
      </p>
      {r.errors.length > 0 && <List title={`${r.errors.length} error${r.errors.length > 1 ? "s" : ""}`} items={r.errors} cls="alert-bad" />}
      {r.warnings.length > 0 && <List title={`${r.warnings.length} warning${r.warnings.length > 1 ? "s" : ""}`} items={r.warnings} cls="alert-warn" />}
    </div>
  );
}

function List({ title, items, cls }: { title: string; items: string[]; cls: string }) {
  return (
    <details open className={`alert ${cls}`}>
      <summary className="cursor-pointer font-medium">{title}</summary>
      <ul className="mt-2 max-h-80 list-disc overflow-auto pl-5 text-sm">{items.slice(0, 500).map((e, i) => <li key={i}>{e}</li>)}</ul>
      {items.length > 500 && <p className="text-sm">…and {items.length - 500} more.</p>}
    </details>
  );
}
