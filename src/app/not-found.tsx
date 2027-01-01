import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md py-10 text-center">
      <h1 className="mb-2 text-2xl font-semibold">Not found</h1>
      <p className="mb-6 text-muted">There is no such page. It may have been deleted, or the address may be mistyped.</p>
      <div className="flex justify-center gap-2">
        <Link href="/" className="btn btn-primary">Faculty directory</Link>
        <Link href="/search" className="btn">Search</Link>
      </div>
    </div>
  );
}
