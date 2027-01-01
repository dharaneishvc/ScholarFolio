import Link from "next/link";
import { SignOutButton } from "@/components/client-bits";
import { LEVELS } from "@/lib/lists";
import type { User } from "@/lib/types";
import { logout } from "@/app/login/actions";

/** The top-right account button. A plain <details>, so it opens without JavaScript. */
export function AccountMenu({ user, profile }: { user: User; profile: { name: string; slug: string } | undefined }) {
  const level = LEVELS.find((l) => l.level === user.level)?.label ?? user.level;
  return (
    <details className="relative">
      <summary className="btn btn-sm cursor-pointer list-none [&::-webkit-details-marker]:hidden" aria-label="Account menu">
        <span className="max-w-32 truncate">{profile?.name ?? user.username.split("@")[0]}</span> ▾
      </summary>
      <div className="card absolute right-0 z-40 mt-2 w-72 max-w-[calc(100vw-2rem)] space-y-2 p-3 text-sm shadow-lg">
        {profile ? <p><Link href={`/people/${profile.slug}`} className="font-medium">{profile.name}</Link></p> : null}
        <p className="break-all text-muted">{user.username}</p>
        <p><span className="badge">{level}</span></p>
        <p><Link href="/account">Your access</Link></p>
        <form action={logout}>
          <SignOutButton title={`Signed in as ${user.username}`} />
        </form>
      </div>
    </details>
  );
}
