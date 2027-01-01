import * as oidc from "openid-client";

// College SSO through OpenID Connect: Microsoft Entra ID, Google Workspace, Keycloak and others.
let config: Promise<oidc.Configuration> | undefined;

export function ssoConfig() {
  config ??= oidc.discovery(new URL(process.env.SSO_ISSUER!), process.env.SSO_CLIENT_ID!, process.env.SSO_CLIENT_SECRET);
  config.catch(() => (config = undefined)); // try again on the next sign-in
  return config;
}

export function appUrl(requestUrl: string) {
  return (process.env.APP_URL ?? new URL(requestUrl).origin).replace(/\/$/, "");
}

/** The email the SSO gives. Entra ID may give it as preferred_username or upn instead. */
export function emailFrom(claims: Record<string, unknown>) {
  for (const k of ["email", "preferred_username", "upn"]) {
    const v = claims[k];
    if (typeof v === "string" && v.includes("@")) return v.trim().toLowerCase();
  }
  return null;
}

export { oidc };
