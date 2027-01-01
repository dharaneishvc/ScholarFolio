import { afterAll, beforeEach, expect, it, vi } from "vitest";

const jar = vi.hoisted(() => ({ token: undefined as string | undefined }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (jar.token ? { value: jar.token } : undefined) }) }));
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Error(`redirect ${url}`); } }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

process.env.AUTH_SECRET = "x".repeat(32);
const { pool } = await import("@/server/db");
const { getUser, requireAdmin, requireMember, requireSignedIn, sign } = await import("@/server/session");
const { run } = await import("@/server/act");

const signIn = async (username: string) => { jar.token = await sign({ sub: username, via: "sso" }, "1h"); };

beforeEach(async () => {
  await pool().query("truncate audit_log, research, person, access restart identity cascade");
  jar.token = undefined;
});

afterAll(async () => {
  await pool().end();
});

it("signs in someone not in access as a viewer", async () => {
  await signIn("reader@sample.edu");
  expect(await getUser()).toEqual({ username: "reader@sample.edu", level: "viewer" });
  await pool().query("insert into access (username, level) values ('reader@sample.edu', 'member')");
  expect(await getUser()).toEqual({ username: "reader@sample.edu", level: "member" });
});

it("refuses a viewer everywhere an editor is needed", async () => {
  await signIn("reader@sample.edu");
  expect(await requireSignedIn()).toMatchObject({ level: "viewer" });
  await expect(requireMember()).rejects.toThrow("redirect /account");
  await expect(requireMember("/add")).rejects.toThrow("redirect /account?denied=1");
  await expect(requireAdmin()).rejects.toThrow("redirect /account?denied=1");
  const fn = vi.fn();
  expect(await run("member", fn)).toEqual({ error: expect.stringMatching(/viewer/) });
  expect(fn).not.toHaveBeenCalled();
});
