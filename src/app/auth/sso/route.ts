import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/rules";
import { ssoEnabled } from "@/server/institute";
import { sign } from "@/server/session";
import { appUrl, oidc, ssoConfig } from "@/server/sso";

/** Starts college SSO: PKCE and state are kept in a short signed cookie. */
export async function GET(req: NextRequest) {
  const base = appUrl(req.url);
  if (!ssoEnabled()) return NextResponse.redirect(`${base}/login`);
  try {
    const config = await ssoConfig();
    const verifier = oidc.randomPKCECodeVerifier();
    const state = oidc.randomState();
    const next = safeNext(req.nextUrl.searchParams.get("next"));
    (await cookies()).set("sso", await sign({ verifier, state, next }, "10m"), {
      httpOnly: true, sameSite: "lax", secure: base.startsWith("https:"), path: "/auth", maxAge: 600,
    });
    const url = oidc.buildAuthorizationUrl(config, {
      redirect_uri: `${base}/auth/callback`,
      scope: "openid email profile",
      code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
      code_challenge_method: "S256",
      state,
    });
    return NextResponse.redirect(url.href);
  } catch (e) {
    console.error("SSO start failed", e);
    return NextResponse.redirect(`${base}/login?error=failed`);
  }
}
