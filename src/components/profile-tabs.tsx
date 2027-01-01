"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { TabItem } from "@/server/queries";
import { CLASSIFICATIONS } from "@/lib/lists";
import { yearsLabel } from "@/lib/rules";
import type { Classification } from "@/lib/types";

/** Both tabs come with the page, so switching is instant. #projects at the end of the address opens the second one. */
export function ProfileTabs({ items, canAdd }: { items: TabItem[]; canAdd: boolean }) {
  const [tab, setTab] = useState<Classification>("Publication");
  const [type, setType] = useState("");
  useEffect(() => {
    const sync = () => setTab(location.hash === "#projects" ? "Project" : "Publication");
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  const all = items.filter((x) => x.classification === tab);
  const types = [...new Set(all.map((x) => x.type))].sort();
  const list = type ? all.filter((x) => x.type === type) : all;
  return <section className="card" id="research-tabs">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex gap-2">
        {CLASSIFICATIONS.map((c) => <button key={c} type="button" aria-pressed={tab === c} className="chip" onClick={() => {
          setTab(c); setType(""); history.replaceState(null, "", `#${c.toLowerCase()}s`);
        }}>{c}s ({items.filter((x) => x.classification === c).length})</button>)}
      </div>
      {canAdd && <Link className="btn btn-sm" href={`/add?classification=${tab}`}>Add</Link>}
    </div>
    {types.length > 1 && <div className="mb-3 flex flex-wrap gap-2">
      {["", ...types].map((t) => <button key={t} type="button" className="chip" aria-pressed={type === t} onClick={() => setType(t)}>{t || "All"} ({t ? all.filter((x) => x.type === t).length : all.length})</button>)}
    </div>}
    {!list.length ? <p className="py-5 text-center text-sm text-muted">No {tab.toLowerCase()}s listed yet.</p> :
      <ul className="divide-y divide-line">{list.map((item) => <li key={item.slug} className="py-3">
        <Link href={`/research/${item.slug}`} className="font-medium">{item.title}</Link>
        <p className="mt-1 text-sm text-muted">{[item.type, yearsLabel(item.year, item.end_year, item.classification), item.role, item.venue, item.funded_by].filter(Boolean).join(" · ")}</p>
      </li>)}</ul>}
  </section>;
}
