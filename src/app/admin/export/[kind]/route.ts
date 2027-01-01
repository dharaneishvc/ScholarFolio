import { csvKinds, exportCsv, type CsvKind } from "@/server/csv";
import { getUser } from "@/server/session";

export async function GET(_: Request, ctx: RouteContext<"/admin/export/[kind]">) {
  const user = await getUser();
  if (user?.level !== "admin") return new Response("Only an admin can export.", { status: 403 });
  const { kind } = await ctx.params;
  if (!Object.hasOwn(csvKinds, kind)) return new Response("Unknown file.", { status: 404 });
  const csv = await exportCsv(kind as CsvKind);
  const day = new Date().toISOString().slice(0, 10);
  return new Response(`\uFEFF${csv}`, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${kind}-${day}.csv"`,
      "cache-control": "no-store",
    },
  });
}
