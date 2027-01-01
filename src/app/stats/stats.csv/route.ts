import { statsCsv } from "@/server/csv";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const parse = (v: string | null) => v && /^\d{4}$/.test(v) ? Number(v) : null;
  const csv = await statsCsv(parse(url.searchParams.get("from")), parse(url.searchParams.get("to")));
  return new Response(`\uFEFF${csv}`, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": "attachment; filename=\"research-statistics.csv\"", "cache-control": "no-store" } });
}
