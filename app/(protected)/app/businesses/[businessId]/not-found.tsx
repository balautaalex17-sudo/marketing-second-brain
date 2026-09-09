import Link from "next/link";
export default function BusinessNotFound() {
  return (
    <section className="op-empty">
      <h1>This business is unavailable</h1>
      <p>It may have been removed, or your business access may have changed.</p>
      <Link className="op-button" href="/app/businesses">
        Return to your businesses
      </Link>
    </section>
  );
}
