import { personPhoto } from "@/server/people";

export async function GET(req: Request, ctx: RouteContext<"/people/[slug]/photo">) {
  const image = await personPhoto((await ctx.params).slug);
  if (!image) return new Response("Photo not found.", { status: 404 });
  const etag = `"${image.v}"`;
  if (req.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers: { etag } });
  return new Response(new Uint8Array(image.photo), { headers: { "content-type": "image/jpeg", etag, "cache-control": "public, max-age=86400" } });
}
