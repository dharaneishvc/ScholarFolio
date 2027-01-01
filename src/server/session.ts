import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { jwtVerify, SignJWT } from "jose";
import { row, rows } from "./db";
import { sampleMode } from "./institute";
import type { User } from "@/lib/types";

const COOKIE = "session";
const HOURS = 12;

function key() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET must be set to at least 32 characters.");
  return new TextEncoder().encode(s);
}

export async function sign(payload: Record<string, unknown>, expires: string) {
  return new SignJWT(payload).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(expires).sign(key());
}

export async function verify<T>(token: string | undefined): Promise<T | null> {
  if (!token) return null;
  try {
    return (await jwtVerify(token, key(), { algorithms: ["HS256"] })).payload as T;
  } catch {
    return null;
  }
}

/** via: "sso" or "sample". A sample sign-in stops working as soon as the site is no longer a sample. */
export async function startSession(username: string, via: "sso" | "sample") {
  const token = await sign({ sub: username, via }, `${HOURS}h`);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: HOURS * 3600,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

/** The signed-in person with their level, read from `access` once per request, so a change works at once. Not listed: viewer. */
export const getUser = cache(async (): Promise<User | null> => {
  const s = await verify<{ sub: string; via: string }>((await cookies()).get(COOKIE)?.value);
  if (!s) return null;
  if (s.via === "sample" && !sampleMode()) return null;
  const a = await row<User>("select username, level from access where username = $1", [s.sub]);
  return a ?? { username: s.sub, level: "viewer" };
});

/** Any signed-in person, viewers too. */
export async function requireSignedIn(next = "/account"): Promise<User> {
  const u = await getUser();
  if (!u) redirect(`/login?next=${encodeURIComponent(next)}`);
  return u;
}

/** A member or an admin. A viewer is sent to their account page, which says how to get more. */
export async function requireMember(next = "/me"): Promise<User> {
  const u = await requireSignedIn(next);
  if (u.level === "viewer") redirect(next === "/me" ? "/account" : "/account?denied=1");
  return u;
}

export async function requireAdmin(next = "/admin/people"): Promise<User> {
  const u = await requireSignedIn(next);
  if (u.level === "viewer") redirect("/account?denied=1");
  if (u.level !== "admin") redirect("/me?denied=1");
  return u;
}

/** The page linked to a signed-in email, if any, for the account menu. */
export const myProfile = cache(async (username: string) =>
  row<{ name: string; slug: string }>("select name, slug from person where username = $1", [username]));

/** Whom a viewer or member asks for more. */
export async function adminEmails() {
  return (await rows<{ username: string }>("select username from access where level = 'admin' order by username")).map((a) => a.username);
}
