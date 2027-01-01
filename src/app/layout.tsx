import type { Metadata, Viewport } from "next";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import "./globals.css";
import { institute, sampleMode, siteOrigin } from "@/server/institute";
import { logoType } from "@/server/logo";
import { getUser, myProfile } from "@/server/session";
import { Pwa } from "@/components/pwa";
import { AccountMenu } from "@/components/account-menu";

export async function generateMetadata(): Promise<Metadata> {
  return {
    metadataBase: await siteOrigin(),
    title: { default: institute.name, template: `%s · ${institute.shortName}` },
    description: institute.description,
    applicationName: institute.shortName,
    openGraph: { type: "website", siteName: institute.name, title: institute.name, description: institute.description },
    twitter: { card: "summary_large_image" },
    appleWebApp: { capable: true, title: institute.shortName, statusBarStyle: "default" },
    icons: {
      icon: [{ url: "/logo", type: logoType(institute.logo) }, { url: "/icons/192.png", type: "image/png", sizes: "192x192" }],
      apple: [{ url: "/icons/apple-180.png", sizes: "180x180" }],
    },
    formatDetection: { telephone: false },
  };
}

export const viewport: Viewport = {
  themeColor: institute.themeColor,
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const user = await getUser();
  const profile = user ? await myProfile(user.username) : undefined;
  return (
    <html lang="en" style={{ "--brand-base": institute.themeColor } as CSSProperties}>
      <body className="flex min-h-dvh flex-col antialiased">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 btn">Skip to content</a>
        <header className="sticky top-0 z-30 border-b border-line bg-panel/95 pt-[env(safe-area-inset-top)] backdrop-blur">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5">
            <Link href="/" className="flex min-w-0 items-center gap-2 text-text no-underline">
              {/* eslint-disable-next-line @next/next/no-img-element -- the logo is the institute's own file, any size */}
              <img src="/logo" alt="" width={32} height={32} className="size-8 shrink-0 rounded" />
              <span className="truncate font-semibold">
                <span className="sm:hidden">{institute.shortName}</span>
                <span className="hidden sm:inline">{institute.name}</span>
              </span>
            </Link>
            <form action="/search" role="search" className="order-last w-full sm:order-none sm:ml-auto sm:w-72">
              <label className="sr-only" htmlFor="q">Search people, publications and projects</label>
              <input id="q" name="q" type="search" className="input" placeholder="Search people and research" enterKeyHint="search" />
            </form>
            <nav className="ml-auto flex flex-wrap items-center justify-end gap-2 sm:ml-0" aria-label="Account">
              <Link href="/help" className="px-1 text-sm">Help</Link>
              {user ? (
                <>
                  {user.level !== "viewer" && <Link href="/add" className="btn btn-sm">Add research</Link>}
                  {user.level === "admin" && <Link href="/admin/people" className="btn btn-sm">Manage site</Link>}
                  {user.level !== "viewer" && <Link href="/me" className="btn btn-sm">My page</Link>}
                  <AccountMenu user={user} profile={profile} />
                </>
              ) : (
                <Link href="/login" className="btn btn-sm">Sign in</Link>
              )}
            </nav>
          </div>
          {user && sampleMode() && (
            <p className="no-print border-t border-line bg-brand-soft px-4 py-1 text-center text-xs">
              Sample site: viewing as <b>{user.username}</b> ({user.level}). <Link href="/login">Switch</Link>
            </p>
          )}
          {user?.level === "viewer" && (
            <p role="status" className="no-print border-t border-line bg-brand-soft px-4 py-1 text-center text-xs">
              You are signed in as a viewer and can&apos;t edit. Ask an admin to give you access. <Link href="/account">Your access</Link>
            </p>
          )}
        </header>
        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
        <footer className="border-t border-line px-4 py-5 text-center text-xs text-muted">
          {institute.name} · <Link href="/">People</Link> · <Link href="/publications">Publications</Link> · <Link href="/projects">Projects</Link> ·           <Link href="/stats">Statistics</Link> · <Link href="/help">Help</Link>
          <Pwa />
          <p className="mt-2">
            Developed by Dharaneish V C ·{" "}
            <a href="https://github.com/dharaneishvc" target="_blank" rel="noopener noreferrer">GitHub</a> ·{" "}
            <a href="https://linkedin.com/in/dharaneishvc" target="_blank" rel="noopener noreferrer">LinkedIn</a>
          </p>
        </footer>
      </body>
    </html>
  );
}
