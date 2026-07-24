import Link from "next/link";

export default function NotFound() {
  return (
    <main className="not-found-page">
      <p className="eyebrow">Page not found</p>
      <h1>This path is outside the circle.</h1>
      <p>The page may have moved, or the invitation link may no longer be valid.</p>
      <Link className="button button-primary" href="/">Return home</Link>
    </main>
  );
}
