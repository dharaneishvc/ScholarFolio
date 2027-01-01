import type { Metadata } from "next";
import { headers } from "next/headers";
import config from "../../institute/institute.json";

type Institute = {
  name: string;
  shortName: string;
  description: string;
  logo: string;
  themeColor: string;
  timeZone: string;
  emailDomains: string[];
  sample: boolean;
};

export const institute: Institute = config;

export function ssoEnabled() {
  return Boolean(process.env.SSO_ISSUER && process.env.SSO_CLIENT_ID);
}

/** The "view as" picker. Never on when SSO is set, so a real site cannot show it by mistake. */
export function sampleMode() {
  return institute.sample && !ssoEnabled();
}

/** The sample site's viewer for "view as": not in `access`, so they can only read. */
export const SAMPLE_VIEWER = "viewer@sample.edu";

/** This site's address, for link previews. APP_URL when set, otherwise the address the visitor used. */
export async function siteOrigin() {
  if (process.env.APP_URL) return new URL(process.env.APP_URL);
  const h = await headers();
  const host = h.get("x-forwarded-host")?.split(",")[0].trim() || h.get("host") || "localhost";
  const proto = h.get("x-forwarded-proto")?.split(",")[0].trim() || (/^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? "http" : "https");
  try {
    return new URL(`${proto}://${host}`);
  } catch {
    return new URL("http://localhost");
  }
}

/** Title and description for a page and its link preview. A page's openGraph replaces the layout's, so it repeats the shared parts. */
export function page(title: string, description?: string): Metadata {
  return {
    title,
    description,
    openGraph: { type: "website", siteName: institute.name, title, description, images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: institute.name }] },
    twitter: { card: "summary_large_image", title, description },
  };
}
