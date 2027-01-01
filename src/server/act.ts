import { revalidatePath } from "next/cache";
import { messageOf } from "./errors";
import { getUser } from "./session";
import type { Result, User } from "@/lib/types";

/** The signed-in member or admin, or the message for anyone else. */
export async function editor(): Promise<User | { error: string }> {
  const user = await getUser();
  if (!user) return { error: "You are signed out. Sign in again; your typing is still on this page." };
  if (user.level === "viewer") return { error: "You are a viewer and can only read. Ask an admin to raise your level." };
  return user;
}

/**
 * Every save goes through here: checks the person, runs the service, refreshes pages,
 * and turns any error into a message for the form. fn may return a success message or warnings.
 */
export async function run(level: User["level"], fn: (user: User) => Promise<string | string[] | number | void>, ok = "Saved."): Promise<Result> {
  const user = await editor();
  if ("error" in user) return user;
  if (level === "admin" && user.level !== "admin") return { error: "Only an admin can do this." };
  try {
    const out = await fn(user);
    revalidatePath("/", "layout");
    return Array.isArray(out) ? { ok, warnings: out } : { ok: typeof out === "string" ? out : ok };
  } catch (e) {
    return { error: messageOf(e) };
  }
}

export function str(fd: FormData, name: string) {
  const v = fd.get(name);
  return typeof v === "string" ? v : "";
}

export function int(fd: FormData, name: string) {
  const n = Number(str(fd, name));
  return Number.isInteger(n) ? n : 0;
}

export function checked(fd: FormData, name: string) {
  return fd.get(name) === "on" || fd.get(name) === "true";
}
