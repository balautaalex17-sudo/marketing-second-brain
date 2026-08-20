import Link from "next/link";

export default function HomePage() {
  return (
    <main className="shell stack">
      <section className="card stack">
        <p className="muted">Marketing Second Brain</p>
        <h1>Secure foundation, ready for the next learning loop.</h1>
        <p>
          This MVP establishes authentication, isolated workspaces, roles, audit logging, and
          durable job wiring. Marketing intelligence is intentionally not implemented yet.
        </p>
        <div className="row">
          <Link className="button" href="/signup">
            Create an account
          </Link>
          <Link href="/login">Sign in</Link>
        </div>
      </section>
    </main>
  );
}
