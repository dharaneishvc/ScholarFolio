import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { pool, row } from "@/server/db";
import { audit } from "@/server/errors";
import { institute } from "@/server/institute";
import { startSession, verify } from "@/server/session";
import { appUrl, emailFrom, oidc, ssoConfig } from "@/server/sso";
import { maySignIn } from "@/lib/rules";

/** SSO comes back here. A college email, or one in `access`, signs in; not in `access` means viewer. For a listed person the first sign-in saves the permanent SSO id (LLD 7.11). */
export async function GET(req: NextRequest) {
  const base = appUrl(req.url);
  const jar = await cookies();
  const saved = await verify<{ verifier: string; state: string; next: string }>(jar.get("sso")?.value);
  jar.delete({ name: "sso", path: "/auth" });
  if (!saved) return NextResponse.redirect(`${base}/login?error=expired`);
  let email: string | null, sub: string;
  try {
    const config = await ssoConfig();
    const current = new URL(`${base}${req.nextUrl.pathname}${req.nextUrl.search}`);
    const tokens = await oidc.authorizationCodeGrant(config, current, { pkceCodeVerifier: saved.verifier, expectedState: saved.state });
    const claims = tokens.claims();
    if (!claims) throw new Error("No ID token");
    email = emailFrom(claims);
    sub = claims.sub;
  } catch (e) {
    console.error("SSO callback failed", e);
    return NextResponse.redirect(`${base}/login?error=failed`);
  }
  if (!email) return NextResponse.redirect(`${base}/login?error=noemail`);
  const a = await row<{ sso_id: string | null }>("select sso_id from access where username = $1", [email]);
  if (!maySignIn(email, institute.emailDomains, !!a)) return NextResponse.redirect(`${base}/login?error=notcollege`);
  if (a?.sso_id && a.sso_id !== sub) return NextResponse.redirect(`${base}/login?error=mismatch`);
  if (a && !a.sso_id) {
    await row("update access set sso_id = $2 where username = $1 and sso_id is null", [email, sub]);
    await audit(pool(), { username: email }, "first sign-in", "access", email, null, { username: email });
  }
  await startSession(email, "sso");
  return NextResponse.redirect(`${base}${saved.next}`);
}
