import type { Db } from "./db";
import type { User } from "@/lib/types";

/** A problem the person can fix. Its message is shown on the form as it is. */
export class UserError extends Error {}

export function fail(message: string): never {
  throw new UserError(message);
}

const constraintMessages: Record<string, string> = {
  person_username_key: "Someone already has that college email.",
  person_slug_key: "That page address is taken. Please try again.",
  research_slug_key: "That page address is taken. Please try again.",
  research_doi_key: "A publication with this DOI is already here.",
  research_person_research_id_person_id_key: "The same person is listed twice.",
  research_person_person_id_fkey: "A person's page was deleted or linked at the same moment. Reload and try again.",
  access_pkey: "That email already has access.",
  person_photo_check: "The photo is too big. Use a smaller one.",
  person_check: "A faculty member needs a school or a department.",
  person_links_check: "Links must be web addresses starting with https://",
  research_year_check: "The year must be between 1900 and 2100.",
  research_check2: "The end year cannot be before the start year.",
};

/** Turns any error into a message for the form. Unknown errors are logged and given a general message. */
export function messageOf(e: unknown): string {
  if (e instanceof UserError) return e.message;
  const pg = e as { code?: string; constraint?: string };
  if (pg?.constraint && constraintMessages[pg.constraint]) return constraintMessages[pg.constraint];
  if (pg?.code === "23505") return "That is already used.";
  if (pg?.code === "23503") return "This is linked from somewhere else, so it cannot be changed this way.";
  if (pg?.code === "23514") return "Some values are not allowed. Check the years, links and emails.";
  if (pg?.code === "40P01" || pg?.code === "40001") return "Someone else saved at the same moment. Please try again.";
  console.error(e);
  return "Something went wrong. Please try again.";
}

/** entity_id is text: a number for people and items, the email for access. */
export async function audit(db: Db, user: User | { username: string }, action: string, entity: string, id: number | string, before: unknown, after: unknown) {
  await db.query(
    "insert into audit_log (username, action, entity, entity_id, before, after) values ($1, $2, $3, $4, $5, $6)",
    [user.username, action, entity, String(id), before === undefined ? null : JSON.stringify(before), after === undefined ? null : JSON.stringify(after)],
  );
}
