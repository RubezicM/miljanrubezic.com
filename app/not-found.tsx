import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found", alternates: { canonical: null } };

export default function NotFound() {
  return (
    <main className="lost">
      <h1>
        Nothing here<span className="lost-dot" />
      </h1>
      <Link href="/">Back to the homepage</Link>
    </main>
  );
}
