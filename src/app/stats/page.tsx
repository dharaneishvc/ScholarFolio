import type { Metadata } from "next";
import { Title, Empty } from "@/components/ui";
import { stats, unlinkedCount } from "@/server/queries";

export const metadata: Metadata = { title: "Statistics" };
export default async function StatsPage({ searchParams }: PageProps<"/stats">) {
  const sp = await searchParams;
  const year = (v: string | string[] | undefined) => typeof v === "string" && /^\d{4}$/.test(v) ? Number(v) : null;
  const from = year(sp.from), to = year(sp.to);
  const [data, unlinked] = await Promise.all([stats(from, to), unlinkedCount(from, to)]);
  const years = [...new Set(data.map((r) => r.year))].sort((a, b) => b - a);
  const grouped = new Map<string, typeof data>();
  for (const r of data) {
    const key = `${r.level}|${r.school ?? ""}|${r.department ?? ""}`;
    grouped.set(key, [...(grouped.get(key) ?? []), r]);
  }
  return <>
    <Title sub="Counts include each item once at institute, school and department levels. School and department totals can overlap.">Research statistics</Title>
    <form className="card mb-5 flex flex-wrap items-end gap-3">
      <label><span className="label">From year</span><input className="input w-36" type="number" name="from" min="1900" max="2100" defaultValue={from ?? ""} /></label>
      <label><span className="label">To year</span><input className="input w-36" type="number" name="to" min="1900" max="2100" defaultValue={to ?? ""} /></label>
      <button className="btn btn-primary">Filter</button><a className="btn" href="/stats">Clear</a>
      <a className="btn" href={`/stats/stats.csv?from=${from ?? ""}&to=${to ?? ""}`}>Download counts CSV</a>
      <a className="btn" href={`/stats/report.csv?from=${from ?? ""}&to=${to ?? ""}`}>Download research report CSV</a>
    </form>
    {unlinked > 0 && <p className="alert alert-warn mb-5">{unlinked} item{unlinked === 1 ? " has" : "s have"} no linked institute authors. These still appear in institute totals.</p>}
    {!data.length ? <Empty>No research to count for this period.</Empty> : <div className="space-y-5">
      {Array.from(grouped.entries()).map(([key, rows]) => {
        const first = rows[0];
        const label = first.level === "Institute" ? "Institute" : [first.school, first.department].filter(Boolean).join(" · ") || first.level;
        return <section key={key} className="card">
          <h2 className="mb-3 text-lg font-semibold">{label}</h2>
          <div className="table-wrap"><table className="table"><thead><tr><th>Year</th><th>Category</th><th>Type</th><th className="num">Count</th></tr></thead><tbody>
            {rows.map((r, i) => <tr key={`${r.classification}-${r.year}-${r.type}-${i}`}><td>{r.year}</td><td>{r.classification}</td><td>{r.type}</td><td className="num">{r.total}</td></tr>)}
          </tbody></table></div>
        </section>;
      })}
      <p className="text-xs text-muted">Years shown: {years.join(", ")}</p>
    </div>}
  </>;
}
