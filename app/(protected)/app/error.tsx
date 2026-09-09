"use client";
import Link from "next/link";
export default function OperatorError({ reset }: { reset: () => void }) {
  return (
    <section className="op-alert op-alert-danger" role="alert">
      <h1>We could not load this workspace</h1>
      <p>
        Your session, membership, or a required service may have changed. Refresh to retry, or sign
        in again.
      </p>
      <div className="op-actions">
        <button className="op-button" type="button" onClick={reset}>
          Try again
        </button>
        <Link href="/login" className="op-button op-button-secondary">
          Sign in
        </Link>
      </div>
    </section>
  );
}
