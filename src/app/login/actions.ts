"use server";

import { redirect } from "next/navigation";
import { row } from "@/server/db";
import { SAMPLE_VIEWER, sampleMode } from "@/server/institute";
import { endSession, startSession } from "@/server/session";
import type { Result } from "@/lib/types";
import { safeNext } from "@/lib/rules";

/** The sample site's "view as" picker. Refused on a real site. */
export async function viewAs(_prev: Result, fd: FormData): Promise<Result> {
  if (!sampleMode()) return { error: "Sign in with your college account." };
  const username = String(fd.get("username") ?? "");
  const ok = username === SAMPLE_VIEWER || await row("select 1 from access where username = $1", [username]);
  if (!ok) return { error: "This person is not in the list now." };
  await startSession(username, "sample");
  redirect(safeNext(String(fd.get("next") ?? "")));
}

export async function logout() {
  await endSession();
  redirect("/");
}
